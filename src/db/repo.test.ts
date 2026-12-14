import type { Transaction } from '@/domain/types'
import { db } from './db'
import { balances, splitBalances, totals } from '@/domain/ledger'
import { loanStatus } from '@/domain/loans'
import { addDebtPayment, addLoan, applySort, undoSort, addLoanPayment, addTransaction, closeLoan, deleteAccount, deleteDebt, deleteLoan, deleteRecurring, deleteTempBudget, deleteTransaction, linkDebtPayments, payCard, runRecurring, saveAccount, saveDebt, saveGoal, saveRecurring, saveTempBudget, unlinkDebtPayment, updateLoan, updateTransaction } from './repo'
import { getSettings, setSetting } from './settings'

const tx = (p: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'accountId'>): Transaction => ({
  amount: 1_000,
  date: 0,
  source: 'manual',
  createdAt: 0,
  updatedAt: 0,
  ...p,
})

async function setup() {
  await db.delete()
  await db.open()
  await db.accounts.clear()
  const base = { kind: 'bank' as const, currency: 'USD', initialBalance: 0, archived: false }
  const old = await saveAccount({ ...base, name: 'Old Visa' })
  const visa = await saveAccount({ ...base, name: 'Visa' })
  const cash = await saveAccount({ ...base, name: 'Cash' })
  await db.transactions.bulkAdd([
    tx({ id: 'e1', type: 'expense', accountId: old }),
    tx({ id: 'i1', type: 'income', accountId: old }),
    tx({ id: 't-old-visa', type: 'transfer', accountId: old, toAccountId: visa }),
    tx({ id: 't-cash-old', type: 'transfer', accountId: cash, toAccountId: old }),
    tx({ id: 'other', type: 'expense', accountId: cash }),
  ])
  return { old, visa, cash }
}

describe('deleteAccount', () => {
  it('moves history to another account and drops self-transfers', async () => {
    const { old, visa, cash } = await setup()
    await setSetting('captureAccountId', old)
    await deleteAccount(old, { kind: 'move', toAccountId: visa })

    expect(await db.accounts.get(old)).toBeUndefined()
    const txs = await db.transactions.toArray()
    expect(txs.map((t) => t.id).sort()).toEqual(['e1', 'i1', 'other', 't-cash-old'])
    expect(txs.find((t) => t.id === 'e1')?.accountId).toBe(visa)
    expect(txs.find((t) => t.id === 't-cash-old')).toMatchObject({ accountId: cash, toAccountId: visa })
    expect((await getSettings()).captureAccountId).toBe('')
  })

  it('deletes every transaction to or from the account', async () => {
    const { old } = await setup()
    await deleteAccount(old, { kind: 'delete' })
    expect((await db.transactions.toArray()).map((t) => t.id)).toEqual(['other'])
  })

  it('refuses to delete the last account or move into itself', async () => {
    const { old, visa, cash } = await setup()
    await expect(deleteAccount(old, { kind: 'move', toAccountId: old })).rejects.toThrow('Pick another account')
    await deleteAccount(old, { kind: 'delete' })
    await deleteAccount(visa, { kind: 'delete' })
    await expect(deleteAccount(cash, { kind: 'delete' })).rejects.toThrow('Keep at least one account')
    expect(await db.accounts.count()).toBe(1)
  })
})

describe('recurring schedules', () => {
  const at = (m: number, day: number) => new Date(2026, m - 1, day, 12).getTime()
  const rent = (accountId: string) => ({ type: 'expense' as const, amount: 80_000, accountId, categoryId: 'rent', payee: 'Rent', frequency: 'monthly' as const, startDate: at(1, 5) })
  const created = async (id: string) => (await db.transactions.toArray()).filter((t) => t.recurringId === id).sort((a, b) => a.date - b.date)

  it('creates each due occurrence once, on its own date', async () => {
    const { cash } = await setup()
    const id = await saveRecurring(rent(cash))
    expect(await runRecurring(at(1, 5))).toBe(1)
    expect(await runRecurring(at(1, 20))).toBe(0)
    expect(await runRecurring(at(3, 10))).toBe(2)
    expect(await runRecurring(at(3, 10))).toBe(0)

    const txs = await created(id)
    expect(txs.map((t) => t.date)).toEqual([at(1, 5), at(2, 5), at(3, 5)])
    expect(txs[0]).toMatchObject({ type: 'expense', amount: 80_000, accountId: cash, categoryId: 'rent', payee: 'Rent', source: 'manual' })
    expect(txs[0]).not.toHaveProperty('frequency')
  })

  it('stops at the end date and when the schedule is deleted', async () => {
    const { cash } = await setup()
    const id = await saveRecurring({ ...rent(cash), endDate: at(2, 28) })
    await runRecurring(at(6, 1))
    expect(await created(id)).toHaveLength(2)

    await deleteRecurring(id)
    await runRecurring(at(12, 1))
    expect(await created(id)).toHaveLength(2)
  })

  it('edits a schedule without recreating the past or moving its start', async () => {
    const { cash } = await setup()
    const id = await saveRecurring(rent(cash))
    await runRecurring(at(2, 10))
    await saveRecurring({ ...rent(cash), id, amount: 85_000, startDate: at(1, 1) })
    expect(await db.recurring.get(id)).toMatchObject({ amount: 85_000, startDate: at(1, 5), generated: 2 })
    await runRecurring(at(3, 10))
    expect((await created(id)).map((t) => t.amount)).toEqual([80_000, 80_000, 85_000])
  })

  it('rejects an end date before the start, and a zero amount', async () => {
    const { cash } = await setup()
    await expect(saveRecurring({ ...rent(cash), endDate: at(1, 4) })).rejects.toThrow('end date')
    await expect(saveRecurring({ ...rent(cash), amount: 0 })).rejects.toThrow('greater than zero')
  })

  it('creates recurring transfers between two accounts', async () => {
    const { visa, cash } = await setup()
    const save = { type: 'transfer' as const, amount: 10_000, accountId: cash, toAccountId: visa, payee: 'To savings', frequency: 'weekly' as const, startDate: at(1, 5) }
    const id = await saveRecurring(save)
    await runRecurring(at(1, 12))
    const txs = await created(id)
    expect(txs).toHaveLength(2)
    expect(txs[0]).toMatchObject({ type: 'transfer', accountId: cash, toAccountId: visa, note: 'To savings' })
    expect(txs[0]).not.toHaveProperty('categoryId')
    expect(txs[0]).not.toHaveProperty('payee')

    await expect(saveRecurring({ ...save, toAccountId: cash })).rejects.toThrow('must differ')
    await expect(saveRecurring({ ...save, toAccountId: undefined })).rejects.toThrow('destination')
    await expect(saveRecurring({ ...rent(cash), categoryId: undefined })).rejects.toThrow('category')
  })

  it('follows the account when it is deleted', async () => {
    const { old, visa, cash } = await setup()
    const id = await saveRecurring(rent(old))
    const kept = await saveRecurring({ type: 'transfer', amount: 100, accountId: cash, toAccountId: old, frequency: 'monthly', startDate: at(1, 5) })
    const self = await saveRecurring({ type: 'transfer', amount: 100, accountId: old, toAccountId: visa, frequency: 'monthly', startDate: at(1, 5) })
    await deleteAccount(old, { kind: 'move', toAccountId: visa })
    expect((await db.recurring.get(id))?.accountId).toBe(visa)
    expect(await db.recurring.get(kept)).toMatchObject({ accountId: cash, toAccountId: visa })
    expect(await db.recurring.get(self)).toBeUndefined()

    await deleteAccount(visa, { kind: 'delete' })
    expect(await db.recurring.count()).toBe(0)
    expect(await db.accounts.get(cash)).toBeDefined()
  })
})

describe('loans', () => {
  const day = (m: number, d: number) => new Date(2026, m - 1, d, 12).getTime()
  const split = async () => splitBalances(await db.accounts.toArray(), balances(await db.accounts.toArray(), await db.transactions.toArray()))
  const status = async (id: string, now = day(6, 1)) => loanStatus((await db.loans.get(id))!, await db.transactions.where('loanId').equals(id).toArray(), now)

  async function fresh() {
    const ids = await setup()
    await db.transactions.clear()
    await db.accounts.update(ids.cash, { initialBalance: 100_000 })
    return ids
  }

  it('moves lent money out of available without spending it, and back with interest', async () => {
    const { cash, visa } = await fresh()
    const id = await addLoan({ person: ' Juan ', principal: 50_000, accountId: cash, lentDate: day(1, 5), expectedTotal: 55_000, dueDate: day(3, 5) })
    expect(await split()).toMatchObject({ available: 50_000, lent: 50_000, total: 100_000 })
    expect(totals(await db.transactions.toArray())).toEqual({ income: 0, expense: 0, net: 0 })
    expect((await db.loans.get(id))?.person).toBe('Juan')

    await addLoanPayment(id, { amount: 20_000, accountId: visa, date: day(2, 1) })
    expect(await split()).toMatchObject({ available: 70_000, lent: 30_000, total: 100_000 })
    expect(await status(id)).toMatchObject({ outstanding: 30_000, remaining: 35_000, state: 'overdue' })

    await addLoanPayment(id, { amount: 35_000, accountId: cash, date: day(3, 1) })
    expect(await split()).toMatchObject({ available: 105_000, lent: 0, total: 105_000 })
    expect(totals(await db.transactions.toArray())).toEqual({ income: 5_000, expense: 0, net: 5_000 })
    expect(await status(id)).toMatchObject({ interestReceived: 5_000, state: 'repaid' })
    const interest = (await db.transactions.toArray()).find((t) => t.type === 'income')!
    expect((await db.categories.get(interest.categoryId!))?.name).toBe('Loan interest')
    expect((await db.accounts.toArray()).filter((a) => a.kind === 'loan')).toHaveLength(1)
  })

  it('validates the terms', async () => {
    const { cash } = await fresh()
    const base = { person: 'Ana', principal: 50_000, accountId: cash, lentDate: day(1, 5) }
    await expect(addLoan({ ...base, expectedTotal: 40_000 })).rejects.toThrow('at least the amount lent')
    await expect(addLoan(base)).rejects.toThrow('either the total')
    await expect(addLoan({ ...base, expectedTotal: 55_000, rateBps: 500 })).rejects.toThrow('either the total')
    await expect(addLoan({ ...base, person: ' ', expectedTotal: 55_000 })).rejects.toThrow('who you lent to')
    await expect(addLoan({ ...base, expectedTotal: 55_000, dueDate: day(1, 1) })).rejects.toThrow('return date')
    expect(await db.loans.count()).toBe(0)
    expect(await db.transactions.count()).toBe(0)
  })

  it('edits terms, accepts less interest, and deletes cleanly', async () => {
    const { cash } = await fresh()
    const id = await addLoan({ person: 'Ana', principal: 50_000, accountId: cash, lentDate: day(1, 5), expectedTotal: 55_000 })
    await updateLoan(id, { person: 'Ana M', rateBps: 500, ratePer: 'month', dueDate: day(4, 5) })
    expect(await db.loans.get(id)).toMatchObject({ person: 'Ana M', principal: 50_000, rateBps: 500 })
    expect(await db.loans.get(id)).not.toHaveProperty('expectedTotal')
    expect(await status(id, day(2, 1))).toMatchObject({ expectedTotal: 57_500 })

    await expect(closeLoan(id)).rejects.toThrow('not fully come back')
    await addLoanPayment(id, { amount: 51_000, accountId: cash, date: day(3, 1) })
    await closeLoan(id, day(3, 2))
    expect(await status(id)).toMatchObject({ state: 'repaid', gain: 1_000 })

    await deleteLoan(id)
    expect(await db.transactions.count()).toBe(0)
    expect(await split()).toMatchObject({ available: 100_000, lent: 0 })
  })

  it('protects the internal account and follows the source account when it is deleted', async () => {
    const { old, visa, cash } = await fresh()
    const kept = await addLoan({ person: 'Ana', principal: 10_000, accountId: old, lentDate: day(1, 5), expectedTotal: 10_000 })
    const lent = (await db.accounts.toArray()).find((a) => a.kind === 'loan')!
    await expect(deleteAccount(lent.id, { kind: 'delete' })).rejects.toThrow('holds your loans')

    await deleteAccount(old, { kind: 'move', toAccountId: visa })
    expect((await db.loans.get(kept))?.accountId).toBe(visa)
    expect(await status(kept)).toMatchObject({ outstanding: 10_000 })

    await deleteAccount(visa, { kind: 'delete' })
    expect(await db.loans.count()).toBe(0)
    expect(await db.transactions.count()).toBe(0)
    await expect(deleteAccount(cash, { kind: 'delete' })).rejects.toThrow('Keep at least one account')
  })
})

describe('temporary budgets', () => {
  const day = (d: number) => new Date(2026, 0, d, 12).getTime()
  const range = { startDate: new Date(2026, 0, 10).getTime(), endDate: new Date(2026, 0, 15, 23, 59, 59, 999).getTime() }
  const expense = (cash: string, date: number, tempBudgetId?: string) =>
    ({ type: 'expense' as const, amount: 1_000, accountId: cash, categoryId: 'c', date, source: 'manual' as const, ...(tempBudgetId ? { tempBudgetId } : {}) })

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(day(12))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('links expenses in range and refuses dates outside it or on income', async () => {
    const { cash } = await setup()
    const trip = await saveTempBudget({ name: ' Trip ', limit: 30_000, ...range })
    expect((await db.tempBudgets.get(trip))?.name).toBe('Trip')
    const id = await addTransaction(expense(cash, day(11), trip))
    expect((await db.transactions.get(id))?.tempBudgetId).toBe(trip)
    await expect(addTransaction(expense(cash, day(20), trip))).rejects.toThrow(/outside the Trip budget/)
    await expect(updateTransaction(id, { date: day(20) })).rejects.toThrow(/outside/)
    await updateTransaction(id, { tempBudgetId: undefined })
    expect(await db.transactions.get(id)).not.toHaveProperty('tempBudgetId')
    const income = await addTransaction({ ...expense(cash, day(11), trip), type: 'income' })
    expect(await db.transactions.get(income)).not.toHaveProperty('tempBudgetId')
  })

  it('keeps a finished budget read-only but lets old expenses keep their link', async () => {
    const { cash } = await setup()
    const trip = await saveTempBudget({ name: 'Trip', limit: 30_000, ...range })
    const id = await addTransaction(expense(cash, day(11), trip))
    vi.setSystemTime(day(20))
    await expect(saveTempBudget({ id: trip, name: 'Trip 2', limit: 30_000, ...range })).rejects.toThrow(/finished/)
    await expect(addTransaction(expense(cash, day(12), trip))).rejects.toThrow(/finished/)
    await updateTransaction(id, { note: 'hotel' })
    expect(await db.transactions.get(id)).toMatchObject({ tempBudgetId: trip, note: 'hotel' })
  })

  it('refuses new dates that would leave linked expenses outside', async () => {
    const { cash } = await setup()
    const trip = await saveTempBudget({ name: 'Trip', limit: 30_000, ...range })
    await addTransaction(expense(cash, day(10), trip))
    await expect(saveTempBudget({ id: trip, name: 'Trip', limit: 30_000, ...range, startDate: day(11) })).rejects.toThrow(/1 expense/)
  })

  it('deleting keeps the expenses and removes their link', async () => {
    const { cash } = await setup()
    const trip = await saveTempBudget({ name: 'Trip', limit: 30_000, ...range })
    const id = await addTransaction(expense(cash, day(11), trip))
    await deleteTempBudget(trip)
    expect(await db.tempBudgets.get(trip)).toBeUndefined()
    expect(await db.transactions.get(id)).not.toHaveProperty('tempBudgetId')
  })
})

describe('debts', () => {
  const dec = (d: number, h = 12) => new Date(2026, 11, d, h).getTime()
  const bank = { lender: 'Bank', balance: 100_000, startDate: dec(1), installment: 40_000, paymentDay: 5 }

  it('records payments as expenses in "Debt payments" and marks the debt paid off', async () => {
    const { cash } = await setup()
    const id = await saveDebt(bank, dec(1))
    await addDebtPayment(id, { amount: 40_000, accountId: cash, date: dec(5) })
    const [payment] = await db.transactions.where('debtId').equals(id).toArray()
    const category = await db.categories.get(payment!.categoryId!)
    expect([payment!.type, payment!.payee, category?.name]).toEqual(['expense', 'Bank', 'Debt payments'])
    await addDebtPayment(id, { amount: 60_000, accountId: cash, date: dec(6) })
    expect((await db.debts.get(id))?.paidOffAt).toBe(dec(6))
    // Deleting the last payment opens it again.
    const last = (await db.transactions.where('debtId').equals(id).toArray()).find((t) => t.amount === 60_000)!
    await deleteTransaction(last.id)
    expect((await db.debts.get(id))?.paidOffAt).toBeUndefined()
  })

  it('pays automatically each month and stops once nothing is owed', async () => {
    const { cash } = await setup()
    const id = await saveDebt({ ...bank, autoPayAccountId: cash }, dec(1))
    const schedule = (await db.recurring.toArray()).find((r) => r.debtId === id)!
    expect([schedule.amount, new Date(schedule.startDate).getDate()]).toEqual([40_000, 5])
    // Months later: three payments are due, but only what is owed gets paid.
    await runRecurring(new Date(2027, 3, 1).getTime())
    const payments = await db.transactions.where('debtId').equals(id).toArray()
    expect(payments.map((p) => p.amount).sort((a, b) => b - a)).toEqual([40_000, 40_000, 20_000])
    expect((await db.debts.get(id))?.paidOffAt).toBeDefined()
    expect((await db.recurring.toArray()).some((r) => r.debtId === id)).toBe(false)
  })

  it('links recorded expenses without changing them, and unlinks them again', async () => {
    const { cash } = await setup()
    const id = await saveDebt(bank, dec(1))
    const expense = { type: 'expense' as const, accountId: cash, payee: 'Bank', source: 'manual' as const }
    const early = await addTransaction({ ...expense, amount: 40_000, date: new Date(2026, 8, 5, 9).getTime() })
    const late = await addTransaction({ ...expense, amount: 60_000, date: dec(3) })
    const before = await db.transactions.get(early)
    const count = await db.transactions.count()

    await linkDebtPayments(id, [early])
    expect(await db.transactions.count()).toBe(count)
    expect(await db.transactions.get(early)).toEqual({ ...before, debtId: id, updatedAt: expect.any(Number) })
    // The payment is older than the debt: the borrowed date moves back to it.
    expect((await db.debts.get(id))?.startDate).toBe(new Date(2026, 8, 5, 12).getTime())

    await linkDebtPayments(id, [late])
    expect((await db.debts.get(id))?.paidOffAt).toBe(dec(3))
    await unlinkDebtPayment(late)
    expect(await db.transactions.get(late)).not.toHaveProperty('debtId')
    expect((await db.debts.get(id))?.paidOffAt).toBeUndefined()
  })

  it('links nothing when one of the picked transactions cannot be a payment', async () => {
    const { cash } = await setup()
    const id = await saveDebt(bank, dec(1))
    const other = await saveDebt({ ...bank, lender: 'Ana' }, dec(1))
    const add = (type: 'expense' | 'income') => addTransaction({ type, amount: 1_000, accountId: cash, date: dec(2), source: 'manual' })
    const [ok, taken, income] = [await add('expense'), await add('expense'), await add('income')]
    await linkDebtPayments(other, [taken])
    await expect(linkDebtPayments(id, [ok, taken])).rejects.toThrow(/already belongs/)
    await expect(linkDebtPayments(id, [ok, income])).rejects.toThrow(/Only expenses/)
    await expect(linkDebtPayments(id, [ok, 'gone'])).rejects.toThrow(/removed/)
    await expect(linkDebtPayments(id, [])).rejects.toThrow(/at least one/)
    expect(await db.transactions.where('debtId').equals(id).count()).toBe(0)
  })

  it('validates terms, and deleting keeps the payments as plain expenses', async () => {
    const { cash } = await setup()
    await expect(saveDebt({ ...bank, lender: ' ' })).rejects.toThrow(/who you owe/)
    await expect(saveDebt({ ...bank, paymentDay: 31 })).rejects.toThrow(/between 1 and 28/)
    await expect(saveDebt({ ...bank, installment: undefined, autoPayAccountId: cash })).rejects.toThrow(/monthly payment/)
    const id = await saveDebt({ ...bank, autoPayAccountId: cash }, dec(1))
    await addDebtPayment(id, { amount: 10_000, accountId: cash, date: dec(2) })
    await deleteDebt(id)
    expect(await db.debts.count()).toBe(0)
    expect(await db.transactions.filter((t) => t.amount === 10_000 && t.payee === 'Bank').first()).not.toHaveProperty('debtId')
    expect((await db.recurring.toArray()).some((r) => r.debtId === id)).toBe(false)
  })
})

describe('goals', () => {
  it('saves trimmed goals and rejects bad targets', async () => {
    await setup()
    const id = await saveGoal({ name: ' Trip ', target: 300_000 })
    expect(await db.goals.get(id)).toMatchObject({ name: 'Trip', target: 300_000 })
    await expect(saveGoal({ name: 'House', target: 0 })).rejects.toThrow(/above zero/)
  })
})

describe('credit cards', () => {
  const base = { currency: 'USD', initialBalance: 0, archived: false }

  async function cards() {
    await db.delete()
    await db.open()
    await db.accounts.clear()
    const bank = await saveAccount({ ...base, kind: 'bank', name: 'Bank' })
    const cash = await saveAccount({ ...base, kind: 'cash', name: 'Cash' })
    const visa = await saveAccount({ ...base, kind: 'card', name: 'Visa', card: { closingDay: 15, dueDay: 5, payFromAccountId: bank, creditLimit: 200_000 } })
    return { bank, cash, visa }
  }

  it('stores card settings on cards only and checks them', async () => {
    const { bank, visa } = await cards()
    expect((await db.accounts.get(visa))?.card).toEqual({ closingDay: 15, dueDay: 5, payFromAccountId: bank, creditLimit: 200_000 })
    const plain = await saveAccount({ ...base, kind: 'bank', name: 'Other', card: { closingDay: 15, dueDay: 5 } })
    expect(await db.accounts.get(plain)).not.toHaveProperty('card')
    const card = (c: NonNullable<Parameters<typeof saveAccount>[0]['card']>) => saveAccount({ ...base, id: visa, kind: 'card', name: 'Visa', card: c })
    await expect(card({ closingDay: 15 })).rejects.toThrow('both')
    await expect(card({ closingDay: 32, dueDay: 5 })).rejects.toThrow('between 1 and 31')
    await expect(card({ creditLimit: 0 })).rejects.toThrow('credit limit')
    await expect(card({ payFromAccountId: visa })).rejects.toThrow('another account')
    await card({})
    expect(await db.accounts.get(visa)).not.toHaveProperty('card')
  })

  it('pays a card with a transfer, leaving expenses untouched', async () => {
    const { bank, visa } = await cards()
    await db.transactions.add(tx({ id: 'buy', type: 'expense', accountId: visa, amount: 32_000 }))
    await payCard(visa, { amount: 32_000, accountId: bank, date: 5 })
    const all = await db.transactions.toArray()
    expect(all.find((t) => t.type === 'transfer')).toMatchObject({ accountId: bank, toAccountId: visa, amount: 32_000, date: 5 })
    expect(totals(all).expense).toBe(32_000)
    const b = balances(await db.accounts.toArray(), all)
    expect([b.get(visa), b.get(bank)]).toEqual([0, -32_000])
    await expect(payCard(visa, { amount: 1, accountId: visa, date: 5 })).rejects.toThrow('Pick the account')
    await expect(payCard(bank, { amount: 1, accountId: visa, date: 5 })).rejects.toThrow('Card not found')
  })

  it('clears the paying account of a card when that account is deleted', async () => {
    const { bank, visa } = await cards()
    await deleteAccount(bank, { kind: 'delete' })
    expect((await db.accounts.get(visa))?.card).toEqual({ closingDay: 15, dueDay: 5, creditLimit: 200_000 })
  })
})

describe('applySort and undoSort', () => {
  const category = (id: string, name: string, kind: 'expense' | 'income' = 'expense') => ({ id, name, kind, icon: 'circle-ellipsis', archived: false, createdAt: 0 })
  async function seed() {
    await db.delete()
    await db.open()
    await db.categories.clear()
    await db.categories.bulkAdd([category('other', 'Other Expense'), category('subs', 'Subscriptions'), category('salary', 'Salary', 'income')])
    await db.transactions.bulkAdd([
      tx({ id: 'u1', type: 'expense', accountId: 'a', categoryId: 'other' }),
      tx({ id: 'u2', type: 'expense', accountId: 'a', categoryId: 'other' }),
      tx({ id: 'n1', type: 'expense', accountId: 'a', categoryId: 'other' }),
      tx({ id: 'keep', type: 'expense', accountId: 'a', categoryId: 'other' }),
      tx({ id: 'in', type: 'income', accountId: 'a', categoryId: 'salary' }),
    ])
  }
  const rides = { key: 'new:1', name: 'Rides', kind: 'expense' as const, icon: 'car' }
  const batch = {
    newCategories: [rides, { key: 'new:2', name: 'Unused', kind: 'expense' as const, icon: 'bus' }],
    moves: [
      { txIds: ['u1', 'u2'], target: 'new:1' },
      { txIds: ['n1', 'in'], target: 'subs' },
    ],
  }
  const categoryOf = async (id: string) => (await db.transactions.get(id))?.categoryId

  it('creates the used categories and moves the movements in one step', async () => {
    await seed()
    expect(await applySort(batch)).toBe(3)
    const made = (await db.categories.toArray()).filter((c) => !['other', 'subs', 'salary'].includes(c.id))
    expect(made.map((c) => c.name)).toEqual(['Rides'])
    expect(await categoryOf('u1')).toBe(made[0]!.id)
    expect(await categoryOf('u2')).toBe(made[0]!.id)
    expect(await categoryOf('n1')).toBe('subs')
    expect(await categoryOf('keep')).toBe('other')
    // An income movement never lands in an expense category.
    expect(await categoryOf('in')).toBe('salary')
  })

  it('undoes the batch and removes the categories it created', async () => {
    await seed()
    await applySort(batch)
    expect(await undoSort()).toBe(3)
    expect(await Promise.all(['u1', 'u2', 'n1'].map(categoryOf))).toEqual(['other', 'other', 'other'])
    expect((await db.categories.toArray()).map((c) => c.name).sort()).toEqual(['Other Expense', 'Salary', 'Subscriptions'])
    expect(await undoSort()).toBe(0)
  })

  it('leaves a movement edited after applying where the user put it', async () => {
    await seed()
    await applySort(batch)
    const ridesId = (await categoryOf('u2'))!
    await db.transactions.update('u1', { categoryId: 'subs' })
    expect(await undoSort()).toBe(2)
    expect(await categoryOf('u1')).toBe('subs')
    expect(await categoryOf('u2')).toBe('other')
    expect(await db.categories.get(ridesId)).toBeUndefined()
  })
})
