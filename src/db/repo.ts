import { loanStatus, splitPayment } from '@/domain/loans'
import { debtStatus, linkEffect, monthlyInterest, nextPaymentDate } from '@/domain/debts'
import { SortUndoSchema, type NewCategory, type SortUndo } from '@/domain/categorySort'
import { dueOccurrences } from '@/domain/recurring'
import { isFinished, linkProblem } from '@/domain/tempBudgets'
import type { Account, Budget, CardSettings, CaptureItem, Category, Debt, Goal, Loan, Recurring, TempBudget, Transaction } from '@/domain/types'
import { db } from './db'

type NewTransaction = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>

export async function addTransaction(input: NewTransaction): Promise<string> {
  validateTransaction(input)
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.transactions.add(await withTempBudget({ ...input, id, createdAt: now, updatedAt: now }, undefined, now))
  return id
}

/** Pass `tempBudgetId: undefined` in `patch` to remove the link. */
export async function updateTransaction(id: string, patch: Partial<NewTransaction>): Promise<void> {
  const current = await db.transactions.get(id)
  if (!current) throw new Error('Transaction not found')
  const now = Date.now()
  const next = { ...current, ...patch, updatedAt: now }
  validateTransaction(next)
  await db.transactions.put(await withTempBudget(next, current.tempBudgetId, now))
  if (current.debtId) await refreshDebt(current.debtId)
}

/** Only expenses carry a temporary budget link, and only one `linkProblem` accepts. */
async function withTempBudget(t: Transaction, previousId: string | undefined, now: number): Promise<Transaction> {
  const { tempBudgetId, ...rest } = t
  if (!tempBudgetId || t.type !== 'expense') return rest
  const problem = linkProblem(t, await db.tempBudgets.get(tempBudgetId), previousId, now)
  if (problem) throw new Error(problem)
  return t
}

/**
 * Turn a recorded income or expense into a transfer, when it turns out to be one
 * side of money moving between own accounts. Category and payee no longer apply.
 */
export async function convertToTransfer(
  id: string,
  input: Pick<Transaction, 'accountId' | 'amount' | 'date'> & { toAccountId: string; note?: string },
): Promise<void> {
  const current = await db.transactions.get(id)
  if (!current) throw new Error('Transaction not found')
  const next: Transaction = { ...current, ...input, type: 'transfer', updatedAt: Date.now() }
  delete next.categoryId
  delete next.payee
  delete next.tempBudgetId
  validateTransaction(next)
  await db.transactions.put(next)
}

export async function deleteTransaction(id: string): Promise<void> {
  const current = await db.transactions.get(id)
  await db.transactions.delete(id)
  if (current?.debtId) await refreshDebt(current.debtId)
}

function validateTransaction(t: Pick<NewTransaction, 'type' | 'amount' | 'accountId' | 'toAccountId'>): void {
  if (!Number.isSafeInteger(t.amount) || t.amount <= 0) throw new Error('Amount must be greater than zero')
  if (t.type === 'transfer') {
    if (!t.toAccountId) throw new Error('Pick a destination account')
    if (t.toAccountId === t.accountId) throw new Error('Source and destination must differ')
  }
}

export type RecurringInput = Omit<Recurring, 'id' | 'createdAt' | 'generated'> & { id?: string }

/**
 * Create or edit a schedule. An edit keeps the start date and what was already created.
 * Call `runRecurring()` afterwards to record the occurrences already due.
 */
export async function saveRecurring(input: RecurringInput): Promise<string> {
  validateTransaction(input)
  if (input.type !== 'transfer' && !input.categoryId) throw new Error('Pick a category')
  const existing = input.id ? await db.recurring.get(input.id) : undefined
  const startDate = existing?.startDate ?? input.startDate
  if (input.endDate !== undefined && input.endDate < startDate) throw new Error('The end date must be on or after the start date')
  const id = existing?.id ?? crypto.randomUUID()
  const payee = input.payee?.trim()
  await db.recurring.put({
    id,
    type: input.type,
    amount: input.amount,
    accountId: input.accountId,
    ...(input.type === 'transfer' ? { toAccountId: input.toAccountId! } : { categoryId: input.categoryId! }),
    frequency: input.frequency,
    startDate,
    ...(payee ? { payee } : {}),
    ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
    generated: existing?.generated ?? 0,
    createdAt: existing?.createdAt ?? Date.now(),
  })
  return id
}

/** Delete a schedule. Transactions it already created are kept. */
export async function deleteRecurring(id: string): Promise<void> {
  await db.recurring.delete(id)
}

/**
 * Create the transactions of every occurrence that has arrived, once each.
 * Returns how many were created.
 */
export async function runRecurring(now: number = Date.now()): Promise<number> {
  return db.transaction('rw', [db.recurring, db.transactions, db.accounts, db.debts], async () => {
    const accountIds = new Set(await db.accounts.toCollection().primaryKeys())
    let created = 0
    for (const rule of await db.recurring.toArray()) {
      if (!accountIds.has(rule.accountId) || (rule.toAccountId && !accountIds.has(rule.toAccountId))) continue
      const due = dueOccurrences(rule, now)
      if (due.dates.length === 0) continue
      if (rule.debtId) {
        created += await runDebtSchedule(rule, due, now)
        continue
      }
      await db.transactions.bulkAdd(
        due.dates.map((date) => ({
          id: crypto.randomUUID(),
          type: rule.type,
          amount: rule.amount,
          accountId: rule.accountId,
          ...(rule.type === 'transfer' ? { toAccountId: rule.toAccountId! } : { categoryId: rule.categoryId! }),
          ...(rule.payee ? (rule.type === 'transfer' ? { note: rule.payee } : { payee: rule.payee }) : {}),
          date,
          source: 'manual' as const,
          recurringId: rule.id,
          createdAt: now,
          updatedAt: now,
        })),
      )
      await db.recurring.update(rule.id, { generated: due.generated })
      created += due.dates.length
    }
    return created
  })
}

/**
 * A debt's automatic payment: one occurrence at a time, stopping once nothing is owed,
 * so a backlog of due months never pays more than the debt. Runs inside `runRecurring`.
 */
async function runDebtSchedule(rule: Recurring, due: { dates: number[]; generated: number }, now: number): Promise<number> {
  const debt = await db.debts.get(rule.debtId!)
  if (!debt || debt.paidOffAt) {
    await db.recurring.delete(rule.id)
    return 0
  }
  let created = 0
  for (const date of due.dates) {
    const { owed } = debtStatus(debt, await db.transactions.where('debtId').equals(debt.id).toArray())
    if (owed <= 0) break
    await db.transactions.add({
      id: crypto.randomUUID(),
      type: 'expense',
      // The last payment covers only what is left.
      amount: Math.min(rule.amount, owed + monthlyInterest(owed, debt.rateBps)),
      accountId: rule.accountId,
      categoryId: rule.categoryId!,
      ...(rule.payee ? { payee: rule.payee } : {}),
      date,
      source: 'manual',
      recurringId: rule.id,
      debtId: debt.id,
      createdAt: now,
      updatedAt: now,
    })
    created++
  }
  await db.recurring.update(rule.id, { generated: due.generated })
  await refreshDebt(debt.id)
  return created
}

const DEBT_CATEGORY = 'Debt payments'

async function debtCategoryId(): Promise<string> {
  const existing = (await db.categories.toArray()).find((c) => c.kind === 'expense' && !c.archived && c.name === DEBT_CATEGORY)
  if (existing) return existing.id
  const id = crypto.randomUUID()
  await db.categories.add({ id, name: DEBT_CATEGORY, kind: 'expense', icon: 'credit-card', archived: false, createdAt: Date.now() })
  return id
}

/** Mark a debt paid off when nothing is owed (and stop its automatic payment), or open it again. */
async function refreshDebt(id: string): Promise<void> {
  await db.transaction('rw', [db.debts, db.transactions, db.recurring], async () => {
    const debt = await db.debts.get(id)
    if (!debt) return
    const payments = await db.transactions.where('debtId').equals(id).toArray()
    const { owed } = debtStatus(debt, payments)
    if (owed <= 0 && !debt.paidOffAt) {
      await db.debts.put({ ...debt, paidOffAt: Math.max(debt.startDate, ...payments.map((p) => p.date)) })
      await db.recurring.filter((r) => r.debtId === id).delete()
    } else if (owed > 0 && debt.paidOffAt) {
      const { paidOffAt: _done, ...open } = debt
      await db.debts.put(open)
    }
  })
}

export type DebtInput = Pick<Debt, 'lender' | 'balance' | 'startDate' | 'installment' | 'paymentDay' | 'rateBps' | 'note'> & {
  id?: string
  /** Record the monthly payment automatically from this account. Needs `installment` and `paymentDay`. */
  autoPayAccountId?: string
}

/** Create or edit a debt, and keep its automatic monthly payment in step with its terms. */
export async function saveDebt(input: DebtInput, now: number = Date.now()): Promise<string> {
  const lender = input.lender.trim()
  if (!lender) throw new Error('Enter who you owe.')
  if (!Number.isSafeInteger(input.balance) || input.balance <= 0) throw new Error('Enter how much you borrowed, above zero.')
  if (input.installment !== undefined && (!Number.isSafeInteger(input.installment) || input.installment <= 0)) throw new Error('The monthly payment must be above zero.')
  if (input.paymentDay !== undefined && (!Number.isInteger(input.paymentDay) || input.paymentDay < 1 || input.paymentDay > 28)) throw new Error('The payment day must be between 1 and 28.')
  if (input.rateBps !== undefined && (!Number.isSafeInteger(input.rateBps) || input.rateBps < 0)) throw new Error('The interest rate must be zero or more.')
  if (input.autoPayAccountId && (!input.installment || !input.paymentDay)) throw new Error('Automatic payments need a monthly payment and a payment day.')

  const debtId = await db.transaction('rw', [db.debts, db.recurring, db.categories, db.accounts], async () => {
    const existing = input.id ? await db.debts.get(input.id) : undefined
    if (input.id && !existing) throw new Error('This debt was removed.')
    const id = existing?.id ?? crypto.randomUUID()
    const note = input.note?.trim()
    const debt: Debt = {
      id,
      lender,
      balance: input.balance,
      startDate: input.startDate,
      ...(input.installment ? { installment: input.installment } : {}),
      ...(input.paymentDay ? { paymentDay: input.paymentDay } : {}),
      ...(input.rateBps ? { rateBps: input.rateBps } : {}),
      ...(note ? { note } : {}),
      ...(existing?.paidOffAt ? { paidOffAt: existing.paidOffAt } : {}),
      createdAt: existing?.createdAt ?? now,
    }
    await db.debts.put(debt)

    const schedule = (await db.recurring.toArray()).find((r) => r.debtId === id)
    if (!input.autoPayAccountId) {
      if (schedule) await db.recurring.delete(schedule.id)
      return id
    }
    const account = await db.accounts.get(input.autoPayAccountId)
    if (!account || account.kind === 'loan') throw new Error('Pick the account the payments leave from.')
    const fields = { amount: input.installment!, accountId: account.id, payee: lender, categoryId: await debtCategoryId() }
    // Same day of the month: keep the schedule and what it already created. Another day: start again from the next due date.
    if (schedule && new Date(schedule.startDate).getDate() === input.paymentDay) await db.recurring.put({ ...schedule, ...fields })
    else {
      if (schedule) await db.recurring.delete(schedule.id)
      await db.recurring.add({ id: crypto.randomUUID(), type: 'expense', frequency: 'monthly', startDate: nextPaymentDate(debt, now), generated: 0, debtId: id, createdAt: now, ...fields })
    }
    return id
  })
  await refreshDebt(debtId)
  return debtId
}

/** Record a payment: an expense in "Debt payments" linked to the debt. */
export async function addDebtPayment(debtId: string, payment: { amount: number; accountId: string; date: number }): Promise<void> {
  if (!Number.isSafeInteger(payment.amount) || payment.amount <= 0) throw new Error('Amount must be greater than zero')
  await db.transaction('rw', [db.debts, db.transactions, db.categories, db.accounts], async () => {
    const debt = await db.debts.get(debtId)
    if (!debt) throw new Error('Debt not found')
    const account = await db.accounts.get(payment.accountId)
    if (!account || account.kind === 'loan') throw new Error('Pick the account the payment leaves from')
    const now = Date.now()
    await db.transactions.add({
      id: crypto.randomUUID(),
      type: 'expense',
      amount: payment.amount,
      accountId: account.id,
      categoryId: await debtCategoryId(),
      payee: debt.lender,
      date: payment.date,
      source: 'manual',
      debtId,
      createdAt: now,
      updatedAt: now,
    })
  })
  await refreshDebt(debtId)
}

/**
 * Count expenses already recorded as payments of a debt. Only the link is added to them.
 * Payments older than the borrowed date move it back. All are linked, or none.
 */
export async function linkDebtPayments(debtId: string, transactionIds: readonly string[]): Promise<void> {
  if (transactionIds.length === 0) throw new Error('Pick at least one payment.')
  await db.transaction('rw', [db.debts, db.transactions, db.recurring], async () => {
    const debt = await db.debts.get(debtId)
    if (!debt) throw new Error('This debt was removed.')
    const picked = (await db.transactions.bulkGet([...new Set(transactionIds)])).map((t) => {
      if (!t) throw new Error('One of these expenses was removed.')
      if (t.type !== 'expense') throw new Error('Only expenses can be payments.')
      if (t.debtId || t.loanId) throw new Error('One of these expenses already belongs to a debt or a loan.')
      return t
    })
    const { startDate } = linkEffect(debt, [], picked)
    const now = Date.now()
    await db.transactions.bulkPut(picked.map((t) => ({ ...t, debtId, updatedAt: now })))
    await db.debts.put({ ...debt, startDate })
    await refreshDebt(debtId)
  })
}

/** Stop counting an expense as a debt payment. The expense stays. */
export async function unlinkDebtPayment(transactionId: string): Promise<void> {
  await db.transaction('rw', [db.debts, db.transactions, db.recurring], async () => {
    const current = await db.transactions.get(transactionId)
    if (!current?.debtId) return
    const { debtId, ...rest } = current
    await db.transactions.put({ ...rest, updatedAt: Date.now() })
    await refreshDebt(debtId)
  })
}

/** Delete a debt and its automatic payment. Payments already made stay as plain expenses. */
export async function deleteDebt(id: string): Promise<void> {
  await db.transaction('rw', [db.debts, db.transactions, db.recurring], async () => {
    await db.transactions
      .where('debtId')
      .equals(id)
      .modify((t) => {
        delete t.debtId
      })
    await db.recurring.filter((r) => r.debtId === id).delete()
    await db.debts.delete(id)
  })
}

export type GoalInput = Pick<Goal, 'name' | 'target' | 'targetDate' | 'accountId'> & { id?: string }

export async function saveGoal(input: GoalInput, now: number = Date.now()): Promise<string> {
  const name = input.name.trim()
  if (!name) throw new Error('Enter a name.')
  if (!Number.isSafeInteger(input.target) || input.target <= 0) throw new Error('Enter a target above zero.')
  const existing = input.id ? await db.goals.get(input.id) : undefined
  const id = existing?.id ?? crypto.randomUUID()
  await db.goals.put({
    id,
    name,
    target: input.target,
    ...(input.targetDate ? { targetDate: input.targetDate } : {}),
    ...(input.accountId ? { accountId: input.accountId } : {}),
    createdAt: existing?.createdAt ?? now,
  })
  return id
}

export async function deleteGoal(id: string): Promise<void> {
  await db.goals.delete(id)
}

const LOAN_INTEREST_CATEGORY = 'Loan interest'
const LOAN_TABLES = () => [db.loans, db.transactions, db.accounts, db.categories, db.settings]

/** The internal account that holds money lent out; created the first time it is needed. */
async function loanAccountId(): Promise<string> {
  const existing = (await db.accounts.toArray()).find((a) => a.kind === 'loan')
  if (existing) return existing.id
  const currency = (await db.settings.get('baseCurrency'))?.value
  const id = crypto.randomUUID()
  await db.accounts.add({ id, name: 'Lent', kind: 'loan', currency: typeof currency === 'string' ? currency : 'USD', initialBalance: 0, archived: false, createdAt: Date.now() })
  return id
}

async function loanInterestCategoryId(): Promise<string> {
  const existing = (await db.categories.toArray()).find((c) => c.kind === 'income' && !c.archived && c.name === LOAN_INTEREST_CATEGORY)
  if (existing) return existing.id
  const id = crypto.randomUUID()
  await db.categories.add({ id, name: LOAN_INTEREST_CATEGORY, kind: 'income', icon: 'trending-up', archived: false, createdAt: Date.now() })
  return id
}

type LoanTerms = Pick<Loan, 'person' | 'dueDate' | 'expectedTotal' | 'rateBps' | 'ratePer' | 'note'>
export type NewLoan = LoanTerms & Pick<Loan, 'principal' | 'accountId' | 'lentDate'>

/** Checked terms, with exactly one of a total or a rate, and no empty optional fields. */
function loanTerms(input: LoanTerms, principal: number, lentDate: number): LoanTerms {
  const person = input.person.trim()
  if (!person) throw new Error('Enter who you lent to')
  if (input.dueDate !== undefined && input.dueDate < lentDate) throw new Error('The return date must be on or after the date you lent')
  const byRate = input.rateBps !== undefined
  if (byRate === (input.expectedTotal !== undefined)) throw new Error('Enter either the total you expect back or an interest rate')
  if (byRate && (!Number.isSafeInteger(input.rateBps) || input.rateBps! < 0)) throw new Error('The interest rate must be zero or more')
  if (!byRate && (!Number.isSafeInteger(input.expectedTotal) || input.expectedTotal! < principal)) throw new Error('The total you expect back must be at least the amount lent')
  const note = input.note?.trim()
  return {
    person,
    ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
    ...(byRate ? { rateBps: input.rateBps!, ratePer: input.ratePer ?? 'month' } : { expectedTotal: input.expectedTotal! }),
    ...(note ? { note } : {}),
  }
}

/** Record money lent: the loan and the transfer that takes it out of the source account. */
export async function addLoan(input: NewLoan): Promise<string> {
  return db.transaction('rw', LOAN_TABLES(), async () => {
    if (!Number.isSafeInteger(input.principal) || input.principal <= 0) throw new Error('Amount must be greater than zero')
    const terms = loanTerms(input, input.principal, input.lentDate)
    const source = await db.accounts.get(input.accountId)
    if (!source || source.kind === 'loan') throw new Error('Pick the account the money leaves from')
    const lent = await loanAccountId()
    const now = Date.now()
    const id = crypto.randomUUID()
    await db.loans.add({ ...terms, id, principal: input.principal, accountId: source.id, lentDate: input.lentDate, createdAt: now })
    await db.transactions.add({
      id: crypto.randomUUID(),
      type: 'transfer',
      amount: input.principal,
      accountId: source.id,
      toAccountId: lent,
      date: input.lentDate,
      note: `Lent to ${terms.person}`,
      source: 'manual',
      loanId: id,
      createdAt: now,
      updatedAt: now,
    })
    return id
  })
}

/** Change a loan's terms. The amount, account and date lent stay as they are. */
export async function updateLoan(id: string, input: LoanTerms): Promise<void> {
  const current = await db.loans.get(id)
  if (!current) throw new Error('Loan not found')
  const { id: _id, principal, accountId, lentDate, createdAt, closedAt } = current
  await db.loans.put({ ...loanTerms(input, principal, lentDate), id, principal, accountId, lentDate, createdAt, ...(closedAt !== undefined ? { closedAt } : {}) })
}

/**
 * Record a repayment into `accountId`. It returns the amount lent first (a transfer back);
 * anything beyond that is interest (an income).
 */
export async function addLoanPayment(loanId: string, payment: { amount: number; accountId: string; date: number }): Promise<void> {
  await db.transaction('rw', LOAN_TABLES(), async () => {
    if (!Number.isSafeInteger(payment.amount) || payment.amount <= 0) throw new Error('Amount must be greater than zero')
    const loan = await db.loans.get(loanId)
    if (!loan) throw new Error('Loan not found')
    const into = await db.accounts.get(payment.accountId)
    if (!into || into.kind === 'loan') throw new Error('Pick the account the money arrives in')
    const txs = await db.transactions.where('loanId').equals(loanId).toArray()
    const { principal, interest } = splitPayment(payment.amount, loanStatus(loan, txs, payment.date).outstanding)
    const now = Date.now()
    const base = { date: payment.date, source: 'manual' as const, loanId, createdAt: now, updatedAt: now }
    if (principal > 0) {
      await db.transactions.add({ ...base, id: crypto.randomUUID(), type: 'transfer', amount: principal, accountId: await loanAccountId(), toAccountId: into.id, note: `${loan.person} paid back` })
    }
    if (interest > 0) {
      await db.transactions.add({ ...base, id: crypto.randomUUID(), type: 'income', amount: interest, accountId: into.id, categoryId: await loanInterestCategoryId(), payee: loan.person, note: `Interest from ${loan.person}` })
    }
  })
}

/** Accept a loan as repaid with less than expected. Only once the amount lent is fully back. */
export async function closeLoan(id: string, now: number = Date.now()): Promise<void> {
  await db.transaction('rw', [db.loans, db.transactions], async () => {
    const loan = await db.loans.get(id)
    if (!loan) throw new Error('Loan not found')
    const txs = await db.transactions.where('loanId').equals(id).toArray()
    if (loanStatus(loan, txs, now).outstanding > 0) throw new Error('The amount lent has not fully come back yet')
    await db.loans.put({ ...loan, closedAt: now })
  })
}

export async function reopenLoan(id: string): Promise<void> {
  const loan = await db.loans.get(id)
  if (!loan) return
  const { closedAt: _closed, ...rest } = loan
  await db.loans.put(rest)
}

/** Delete a loan and all its movements, as if it had not been lent. */
export async function deleteLoan(id: string): Promise<void> {
  await db.transaction('rw', [db.loans, db.transactions], async () => {
    await db.transactions.where('loanId').equals(id).delete()
    await db.loans.delete(id)
  })
}

const isDay = (d: number | undefined) => d === undefined || (Number.isInteger(d) && d >= 1 && d <= 31)

/** Card settings as they are stored: only on cards, only the fields that are set. Throws when they don't add up. */
async function cardSettings(id: string, input: Pick<Account, 'kind' | 'card'>): Promise<CardSettings | undefined> {
  if (input.kind !== 'card' || !input.card) return undefined
  const { closingDay, dueDay, payFromAccountId, creditLimit } = input.card
  if (!isDay(closingDay) || !isDay(dueDay)) throw new Error('Closing and due days must be between 1 and 31.')
  if ((closingDay === undefined) !== (dueDay === undefined)) throw new Error('Set both the closing day and the due day, or neither.')
  if (creditLimit !== undefined && (!Number.isSafeInteger(creditLimit) || creditLimit <= 0)) throw new Error('The credit limit must be greater than zero.')
  if (payFromAccountId) {
    const from = await db.accounts.get(payFromAccountId)
    if (!from || from.id === id || from.kind === 'card' || from.kind === 'loan') throw new Error('Pick another account, not a card, to pay this card from.')
  }
  const card: CardSettings = {
    ...(closingDay !== undefined && dueDay !== undefined ? { closingDay, dueDay } : {}),
    ...(payFromAccountId ? { payFromAccountId } : {}),
    ...(creditLimit !== undefined ? { creditLimit } : {}),
  }
  return Object.keys(card).length ? card : undefined
}

export async function saveAccount(input: Omit<Account, 'id' | 'createdAt'> & { id?: string }): Promise<string> {
  const id = input.id ?? crypto.randomUUID()
  const existing = input.id ? await db.accounts.get(input.id) : undefined
  const { card: _card, ...rest } = input
  const card = await cardSettings(id, input)
  await db.accounts.put({ ...rest, ...(card ? { card } : {}), id, createdAt: existing?.createdAt ?? Date.now() })
  return id
}

/**
 * Pay a card: a transfer from another account into it. Never an expense, since the
 * purchases already counted when they were made.
 */
export async function payCard(cardId: string, payment: { amount: number; accountId: string; date: number }): Promise<void> {
  await db.transaction('rw', [db.accounts, db.transactions], async () => {
    const card = await db.accounts.get(cardId)
    if (card?.kind !== 'card') throw new Error('Card not found')
    const from = await db.accounts.get(payment.accountId)
    if (!from || from.id === cardId || from.kind === 'card' || from.kind === 'loan') throw new Error('Pick the account the payment leaves from')
    const t = { type: 'transfer' as const, amount: payment.amount, accountId: from.id, toAccountId: cardId }
    validateTransaction(t)
    const now = Date.now()
    await db.transactions.add({ ...t, id: crypto.randomUUID(), date: payment.date, note: `${card.name} payment`, source: 'manual', createdAt: now, updatedAt: now })
  })
}

export type DeleteAccountMode = { kind: 'move'; toAccountId: string } | { kind: 'delete' }

/**
 * Delete an account for good. Its transactions move to another account or are
 * deleted with it. Transfers that would become self-transfers after a move are removed.
 */
export async function deleteAccount(id: string, mode: DeleteAccountMode): Promise<void> {
  await db.transaction('rw', [db.accounts, db.transactions, db.settings, db.recurring, db.loans], async () => {
    const all = await db.accounts.toArray()
    if (all.find((a) => a.id === id)?.kind === 'loan') throw new Error("This account holds your loans and can't be deleted.")
    // The internal "Lent" account doesn't count as one of the user's accounts.
    if (all.filter((a) => a.kind !== 'loan').length <= 1) throw new Error('Keep at least one account. Add another one first.')
    if (mode.kind === 'move' && (mode.toAccountId === id || !(await db.accounts.get(mode.toAccountId)))) {
      throw new Error('Pick another account to move the transactions to.')
    }
    const related = await db.transactions.where('accountId').equals(id).or('toAccountId').equals(id).toArray()

    if (mode.kind === 'delete') {
      await db.transactions.bulkDelete(related.map((t) => t.id))
    } else {
      const to = mode.toAccountId
      const now = Date.now()
      const moved = related.map((t) => ({
        ...t,
        accountId: t.accountId === id ? to : t.accountId,
        ...(t.toAccountId ? { toAccountId: t.toAccountId === id ? to : t.toAccountId } : {}),
        updatedAt: now,
      }))
      const selfTransfers = moved.filter((t) => t.type === 'transfer' && t.accountId === t.toAccountId)
      await db.transactions.bulkDelete(selfTransfers.map((t) => t.id))
      await db.transactions.bulkPut(moved.filter((t) => !selfTransfers.includes(t)))
    }

    // Loans made from this account follow the same choice: gone with all their movements, or moved.
    const loans = (await db.loans.toArray()).filter((l) => l.accountId === id)
    if (mode.kind === 'delete') {
      for (const l of loans) await db.transactions.where('loanId').equals(l.id).delete()
      await db.loans.bulkDelete(loans.map((l) => l.id))
    } else await db.loans.bulkPut(loans.map((l) => ({ ...l, accountId: mode.toAccountId })))

    // Schedules follow the same choice as the transactions.
    const schedules = (await db.recurring.toArray()).filter((r) => r.accountId === id || r.toAccountId === id)
    if (mode.kind === 'delete') await db.recurring.bulkDelete(schedules.map((r) => r.id))
    else {
      const to = mode.toAccountId
      const moved = schedules.map((r) => ({
        ...r,
        accountId: r.accountId === id ? to : r.accountId,
        ...(r.toAccountId ? { toAccountId: r.toAccountId === id ? to : r.toAccountId } : {}),
      }))
      // Like transactions: a transfer between the two accounts would become a self-transfer.
      const self = moved.filter((r) => r.type === 'transfer' && r.accountId === r.toAccountId)
      await db.recurring.bulkDelete(self.map((r) => r.id))
      await db.recurring.bulkPut(moved.filter((r) => !self.includes(r)))
    }

    await db.accounts.delete(id)
    // Cards paid from this account keep everything else.
    for (const a of all) {
      if (a.card?.payFromAccountId !== id) continue
      const { payFromAccountId: _gone, ...card } = a.card
      await db.accounts.put({ ...a, card })
    }
    const capture = await db.settings.get('captureAccountId')
    if (capture?.value === id) await db.settings.put({ key: 'captureAccountId', value: '' })
  })
}

export async function saveCategory(input: Omit<Category, 'id' | 'createdAt'> & { id?: string }): Promise<string> {
  if (!input.name.trim()) throw new Error('Name is required')
  const id = input.id ?? crypto.randomUUID()
  const existing = input.id ? await db.categories.get(input.id) : undefined
  await db.categories.put({ ...input, name: input.name.trim(), id, createdAt: existing?.createdAt ?? Date.now() })
  return id
}

export async function saveBudget(input: Omit<Budget, 'id' | 'createdAt'>): Promise<void> {
  const existing = await db.budgets.where('categoryId').equals(input.categoryId).first()
  await db.budgets.put({
    ...input,
    id: existing?.id ?? crypto.randomUUID(),
    createdAt: existing?.createdAt ?? Date.now(),
  })
}

export async function deleteBudget(id: string): Promise<void> {
  await db.budgets.delete(id)
}

export type TempBudgetInput = Pick<TempBudget, 'name' | 'limit' | 'startDate' | 'endDate'> & { id?: string }

/** Create or edit a temporary budget. A finished one is read-only. */
export async function saveTempBudget(input: TempBudgetInput, now: number = Date.now()): Promise<string> {
  const name = input.name.trim()
  if (!name) throw new Error('Enter a name.')
  if (!Number.isSafeInteger(input.limit) || input.limit <= 0) throw new Error('Enter a limit above zero.')
  if (input.endDate < input.startDate) throw new Error('The end date must be on or after the start date.')
  return db.transaction('rw', [db.tempBudgets, db.transactions], async () => {
    const existing = input.id ? await db.tempBudgets.get(input.id) : undefined
    if (input.id && !existing) throw new Error('This budget was removed.')
    if (existing && isFinished(existing, now)) throw new Error("This budget has finished and can't be changed.")
    const id = existing?.id ?? crypto.randomUUID()
    if (existing) {
      const outside = (await db.transactions.where('tempBudgetId').equals(id).toArray()).filter((t) => t.date < input.startDate || t.date > input.endDate)
      if (outside.length > 0) {
        throw new Error(`${outside.length === 1 ? '1 expense' : `${outside.length} expenses`} in this budget would fall outside these dates. Move or unlink them first.`)
      }
    }
    await db.tempBudgets.put({ id, name, limit: input.limit, startDate: input.startDate, endDate: input.endDate, createdAt: existing?.createdAt ?? now })
    return id
  })
}

/** Delete a temporary budget. Its expenses stay and only lose the link. */
export async function deleteTempBudget(id: string): Promise<void> {
  await db.transaction('rw', [db.tempBudgets, db.transactions], async () => {
    await db.transactions
      .where('tempBudgetId')
      .equals(id)
      .modify((t) => {
        delete t.tempBudgetId
      })
    await db.tempBudgets.delete(id)
  })
}

export async function addCapture(
  input: Pick<CaptureItem, 'origin' | 'text' | 'sourceApp' | 'image' | 'groupId' | 'groupIndex'> & { receivedAt?: number },
): Promise<string> {
  const id = crypto.randomUUID()
  await db.captures.add({ receivedAt: Date.now(), ...input, id, status: 'pending' })
  return id
}

/**
 * Apply a sort batch in one step: create the new categories, move the movements, and keep what undo needs.
 * Each move's `target` is a category id or the `key` of one of `newCategories`.
 */
export async function applySort(input: { newCategories: readonly NewCategory[]; moves: ReadonlyArray<{ txIds: readonly string[]; target: string }> }): Promise<number> {
  return db.transaction('rw', [db.categories, db.transactions, db.settings], async () => {
    const now = Date.now()
    const wanted = new Set(input.moves.map((m) => m.target))
    const created = new Map<string, string>()
    for (const [i, n] of input.newCategories.entries()) {
      if (!wanted.has(n.key)) continue
      const id = crypto.randomUUID()
      // createdAt offset keeps the batch in the proposed order in lists.
      await db.categories.add({ id, name: n.name, kind: n.kind, icon: n.icon, archived: false, createdAt: now + i })
      created.set(n.key, id)
    }
    const undo: SortUndo = { appliedAt: now, createdCategoryIds: [...created.values()], moves: [] }
    for (const move of input.moves) {
      const to = created.get(move.target) ?? move.target
      const category = await db.categories.get(to)
      if (!category) continue
      for (const t of await db.transactions.bulkGet([...move.txIds])) {
        if (!t || !t.categoryId || t.type !== category.kind || t.categoryId === to) continue
        undo.moves.push({ id: t.id, from: t.categoryId, to })
        await db.transactions.update(t.id, { categoryId: to, updatedAt: now })
      }
    }
    await db.settings.put({ key: 'lastCategorySort', value: undo })
    return undo.moves.length
  })
}

/** Undo the last sort batch. Movements edited since keep their category; created categories go only if empty again. */
export async function undoSort(): Promise<number> {
  return db.transaction('rw', [db.categories, db.transactions, db.budgets, db.settings], async () => {
    const stored = SortUndoSchema.safeParse((await db.settings.get('lastCategorySort'))?.value)
    await db.settings.put({ key: 'lastCategorySort', value: null })
    if (!stored.success) return 0
    const now = Date.now()
    let restored = 0
    for (const m of stored.data.moves) {
      const t = await db.transactions.get(m.id)
      if (!t || t.categoryId !== m.to) continue
      await db.transactions.update(m.id, { categoryId: m.from, updatedAt: now })
      restored += 1
    }
    for (const id of stored.data.createdCategoryIds) {
      const inUse = (await db.transactions.where('categoryId').equals(id).count()) > 0 || (await db.budgets.where('categoryId').equals(id).count()) > 0
      if (!inUse) await db.categories.delete(id)
    }
    return restored
  })
}
