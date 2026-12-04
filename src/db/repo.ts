import { dueOccurrences } from '@/domain/recurring'
import type { Account, Budget, CaptureItem, Category, Recurring, Transaction } from '@/domain/types'
import { db } from './db'

type NewTransaction = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>

export async function addTransaction(input: NewTransaction): Promise<string> {
  validateTransaction(input)
  const now = Date.now()
  const id = crypto.randomUUID()
  await db.transactions.add({ ...input, id, createdAt: now, updatedAt: now })
  return id
}

export async function updateTransaction(id: string, patch: Partial<NewTransaction>): Promise<void> {
  const current = await db.transactions.get(id)
  if (!current) throw new Error('Transaction not found')
  const next = { ...current, ...patch, updatedAt: Date.now() }
  validateTransaction(next)
  await db.transactions.put(next)
}

export async function deleteTransaction(id: string): Promise<void> {
  await db.transactions.delete(id)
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
  return db.transaction('rw', [db.recurring, db.transactions, db.accounts], async () => {
    const accountIds = new Set(await db.accounts.toCollection().primaryKeys())
    let created = 0
    for (const rule of await db.recurring.toArray()) {
      if (!accountIds.has(rule.accountId) || (rule.toAccountId && !accountIds.has(rule.toAccountId))) continue
      const due = dueOccurrences(rule, now)
      if (due.dates.length === 0) continue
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

export async function saveAccount(input: Omit<Account, 'id' | 'createdAt'> & { id?: string }): Promise<string> {
  const id = input.id ?? crypto.randomUUID()
  const existing = input.id ? await db.accounts.get(input.id) : undefined
  await db.accounts.put({ ...input, id, createdAt: existing?.createdAt ?? Date.now() })
  return id
}

export type DeleteAccountMode = { kind: 'move'; toAccountId: string } | { kind: 'delete' }

/**
 * Delete an account for good. Its transactions move to another account or are
 * deleted with it. Transfers that would become self-transfers after a move are removed.
 */
export async function deleteAccount(id: string, mode: DeleteAccountMode): Promise<void> {
  await db.transaction('rw', [db.accounts, db.transactions, db.settings, db.recurring], async () => {
    if ((await db.accounts.count()) <= 1) throw new Error('Keep at least one account. Add another one first.')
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

export async function addCapture(
  input: Pick<CaptureItem, 'origin' | 'text' | 'sourceApp' | 'image' | 'groupId' | 'groupIndex'> & { receivedAt?: number },
): Promise<string> {
  const id = crypto.randomUUID()
  await db.captures.add({ receivedAt: Date.now(), ...input, id, status: 'pending' })
  return id
}
