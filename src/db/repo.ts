import type { Account, Budget, CaptureItem, Category, Transaction } from '@/domain/types'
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

function validateTransaction(t: NewTransaction): void {
  if (!Number.isSafeInteger(t.amount) || t.amount <= 0) throw new Error('Amount must be greater than zero')
  if (t.type === 'transfer') {
    if (!t.toAccountId) throw new Error('Pick a destination account')
    if (t.toAccountId === t.accountId) throw new Error('Source and destination must differ')
  }
}

export async function saveAccount(input: Omit<Account, 'id' | 'createdAt'> & { id?: string }): Promise<string> {
  const id = input.id ?? crypto.randomUUID()
  const existing = input.id ? await db.accounts.get(input.id) : undefined
  await db.accounts.put({ ...input, id, createdAt: existing?.createdAt ?? Date.now() })
  return id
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
  input: Pick<CaptureItem, 'origin' | 'text' | 'sourceApp' | 'image' | 'groupId'> & { receivedAt?: number },
): Promise<string> {
  const id = crypto.randomUUID()
  await db.captures.add({ receivedAt: Date.now(), ...input, id, status: 'pending' })
  return id
}
