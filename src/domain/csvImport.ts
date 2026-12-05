import { z } from 'zod'
import { parseAmount } from './money'
import type { Account, AccountKind, Category, CategoryKind, Minor, TransactionType } from './types'

/**
 * Import of a transactions CSV with these columns:
 * "TIME","TYPE","AMOUNT","CATEGORY","ACCOUNT","NOTES"
 * "Jan 06, 2025 7:40 PM","(-) Expense","7.50","Food","MY-CASH",""
 * Transfers use "(*) Transfer" and "FROM->TO" in ACCOUNT.
 */

/** Minimal RFC 4180 reader that also tolerates spaces around quoted fields. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  let wasQuoted = false
  const src = text.replace(/^﻿/, '')
  const endField = () => {
    row.push(wasQuoted ? field : field.trim())
    field = ''
    wasQuoted = false
  }
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') {
      quoted = true
      wasQuoted = true
      field = ''
    } else if (c === ',') endField()
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      endField()
      if (row.some((f) => f !== '')) rows.push(row)
      row = []
    } else if (!wasQuoted) field += c
  }
  endField()
  if (row.some((f) => f !== '')) rows.push(row)
  return rows
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "Jan 05, 2025 9:15 AM" in local time. NaN when it doesn't match. */
export function parseCsvDate(value: string): number {
  const m = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2})(?::(\d{2}))? ?([AaPp][Mm])?$/.exec(value.trim())
  if (!m) return Number.NaN
  const month = MONTHS.indexOf(m[1]!.toLowerCase())
  if (month < 0) return Number.NaN
  let hour = Number(m[4])
  const ampm = m[7]?.toLowerCase()
  if (ampm === 'pm' && hour < 12) hour += 12
  if (ampm === 'am' && hour === 12) hour = 0
  return new Date(Number(m[3]), month, Number(m[2]), hour, Number(m[5]), Number(m[6] ?? 0)).getTime()
}

export const CsvRowSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.enum(['income', 'expense']),
    date: z.number().finite(),
    amount: z.number().int().positive(),
    category: z.string().max(100),
    account: z.string().min(1).max(100),
    note: z.string().max(2_000),
  }),
  z.object({
    type: z.literal('transfer'),
    date: z.number().finite(),
    amount: z.number().int().positive(),
    account: z.string().min(1).max(100),
    toAccount: z.string().min(1).max(100),
    note: z.string().max(2_000),
  }),
])
export type CsvRow = z.infer<typeof CsvRowSchema>

export interface ParsedCsv {
  rows: CsvRow[]
  /** 1-based line numbers (header = 1) that could not be read. */
  invalidLines: number[]
}

const TYPES: Record<string, TransactionType> = { expense: 'expense', income: 'income', transfer: 'transfer' }

export function parseTransactionsCsv(text: string): ParsedCsv {
  const [header, ...body] = parseCsv(text)
  const cols = (header ?? []).map((h) => h.trim().toUpperCase())
  const at = (name: string) => cols.indexOf(name)
  const idx = { time: at('TIME'), type: at('TYPE'), amount: at('AMOUNT'), category: at('CATEGORY'), account: at('ACCOUNT'), notes: at('NOTES') }
  if (idx.time < 0 || idx.type < 0 || idx.amount < 0 || idx.account < 0) {
    throw new Error('This CSV is not supported: expected TIME, TYPE, AMOUNT and ACCOUNT columns.')
  }
  const rows: CsvRow[] = []
  const invalidLines: number[] = []
  body.forEach((cells, i) => {
    const get = (j: number) => (j >= 0 ? (cells[j] ?? '').trim() : '')
    const type = TYPES[get(idx.type).replace(/^\(.\)\s*/, '').toLowerCase()]
    const base = { date: parseCsvDate(get(idx.time)), amount: Math.abs(parseAmount(get(idx.amount)) ?? 0), note: get(idx.notes) }
    let candidate: unknown
    if (type === 'transfer') {
      const [from, to] = get(idx.account).split('->').map((s) => s.trim())
      candidate = { ...base, type, account: from, toAccount: to }
    } else {
      candidate = { ...base, type, account: get(idx.account), category: get(idx.category) }
    }
    const parsed = CsvRowSchema.safeParse(candidate)
    if (parsed.success) rows.push(parsed.data)
    else invalidLines.push(i + 2)
  })
  return { rows, invalidLines }
}

/** Category values that mean "no category". */
const NO_CATEGORY = /^(-|none|sent to deleted account|received from deleted account)?$/i

/** Common category names that match a Dime Box starter category. */
const ALIASES: Record<CategoryKind, Record<string, string>> = {
  expense: {
    food: 'Food & Dining',
    transportation: 'Transport',
    telephone: 'Phone & Internet',
    tax: 'Taxes & Fees',
    gif: 'Gifts & Donations',
    gift: 'Gifts & Donations',
    pet: 'Pets',
    beauty: 'Personal Care',
    home: 'Housing & Rent',
  },
  income: { gift: 'Gifts Received', interest: 'Investments' },
}

/** Icons for common category names that have no Dime Box equivalent. */
const NEW_ICONS: Record<string, string> = {
  bills: 'zap',
  car: 'car',
  clothing: 'shirt',
  electronics: 'smartphone',
  social: 'coffee',
  sport: 'dumbbell',
  borrow: 'credit-card',
  payment: 'wallet',
  found: 'piggy-bank',
  grants: 'landmark',
  lost: 'circle-ellipsis',
}

const norm = (s: string) => s.trim().toLowerCase()

export function guessAccountKind(name: string): AccountKind {
  const n = norm(name)
  if (/cash|efectivo/.test(n)) return 'cash'
  if (/sav|ahorro/.test(n)) return 'savings'
  if (/card|visa|master|tarjeta/.test(n)) return 'card'
  if (/deuda|debt|loan|inv/.test(n)) return 'other'
  return 'bank'
}

/** Account names used in the file, most used first. */
export function csvAccountNames(rows: CsvRow[]): string[] {
  const uses = new Map<string, number>()
  const add = (n: string) => uses.set(n, (uses.get(n) ?? 0) + 1)
  for (const r of rows) {
    add(r.account)
    if (r.type === 'transfer') add(r.toAccount)
  }
  return [...uses].sort((a, b) => b[1] - a[1]).map(([n]) => n)
}

/**
 * Default target for each file account (names most used first): an existing account
 * with the same name; else the most used cash-like name goes to the oldest cash account;
 * else '' (create it).
 */
export function defaultAccountMapping(
  names: string[],
  accounts: Pick<Account, 'id' | 'name' | 'kind' | 'archived' | 'createdAt'>[],
): Record<string, string> {
  const active = accounts.filter((a) => !a.archived)
  const mapping: Record<string, string> = Object.fromEntries(names.map((n) => [n, active.find((a) => norm(a.name) === norm(n))?.id ?? '']))
  const used = new Set(Object.values(mapping).filter(Boolean))
  const cash = active.filter((a) => a.kind === 'cash' && !used.has(a.id)).sort((a, b) => a.createdAt - b.createdAt)[0]
  const cashName = names.find((n) => !mapping[n] && guessAccountKind(n) === 'cash')
  if (cash && cashName) mapping[cashName] = cash.id
  return mapping
}

type NewAccount = Omit<Account, 'createdAt'>
type NewCategory = Omit<Category, 'createdAt'>
export interface PlannedTransaction {
  type: TransactionType
  amount: Minor
  accountId: string
  toAccountId?: string
  categoryId?: string
  date: number
  note?: string
}

export interface ImportPlan {
  accounts: NewAccount[]
  categories: NewCategory[]
  transactions: PlannedTransaction[]
  /** Rows not added: already present (same date, type, amount and accounts), or transfers to the same account. */
  skipped: number
  /** New starting balances for existing accounts, so they end at the balance given for them. */
  initialBalances: Array<{ accountId: string; initialBalance: Minor }>
}

export interface PlanContext {
  accounts: Account[]
  categories: Category[]
  /** File account name → existing account id, or '' to create it. */
  accountMapping: Record<string, string>
  currency: string
  existing: Array<Pick<PlannedTransaction, 'type' | 'amount' | 'accountId' | 'toAccountId' | 'date'>>
  /**
   * File account name → its current balance. The CSV has no starting balances,
   * so the target account's starting balance is set to make it end at this amount.
   */
  targetBalances?: Record<string, Minor>
  newId?: () => string
}

type Movement = Pick<PlannedTransaction, 'type' | 'amount' | 'accountId' | 'toAccountId'>

/** What a movement adds to (or takes from) an account. */
function effect(accountId: string, t: Movement): Minor {
  if (t.type === 'transfer') return (t.toAccountId === accountId ? t.amount : 0) - (t.accountId === accountId ? t.amount : 0)
  if (t.accountId !== accountId) return 0
  return t.type === 'income' ? t.amount : -t.amount
}

const key = (t: Pick<PlannedTransaction, 'type' | 'amount' | 'accountId' | 'toAccountId' | 'date'>) =>
  `${t.type}|${t.amount}|${t.accountId}|${t.toAccountId ?? ''}|${t.date}`

/** Turn parsed rows into the accounts, categories and transactions to add. Pure. */
export function planCsvImport(rows: CsvRow[], ctx: PlanContext): ImportPlan {
  const newId = ctx.newId ?? (() => crypto.randomUUID())
  const accounts: NewAccount[] = []
  const accountIds = new Map<string, string>()
  const accountId = (name: string) => {
    const mapped = ctx.accountMapping[name]
    if (mapped && ctx.accounts.some((a) => a.id === mapped)) return mapped
    let id = accountIds.get(name)
    if (!id) {
      id = newId()
      accountIds.set(name, id)
      accounts.push({ id, name, kind: guessAccountKind(name), currency: ctx.currency, initialBalance: 0, archived: false })
    }
    return id
  }

  const categories: NewCategory[] = []
  const categoryIds = new Map<string, string>()
  const findCategory = (kind: CategoryKind, name: string) =>
    ctx.categories.find((c) => c.kind === kind && !c.archived && norm(c.name) === norm(name))?.id
  const categoryId = (kind: CategoryKind, raw: string) => {
    const name = NO_CATEGORY.test(raw.trim()) ? (kind === 'expense' ? 'Other Expense' : 'Other Income') : raw.trim()
    const cacheKey = `${kind}|${norm(name)}`
    const cached = categoryIds.get(cacheKey)
    if (cached) return cached
    const alias = ALIASES[kind][norm(name)]
    let id = findCategory(kind, name) ?? (alias ? findCategory(kind, alias) : undefined)
    if (!id) {
      id = newId()
      categories.push({ id, name, kind, icon: NEW_ICONS[norm(name)] ?? 'circle-ellipsis', archived: false })
    }
    categoryIds.set(cacheKey, id)
    return id
  }

  // Each existing transaction matches at most one row, so two identical rows in the file both import once.
  const existing = new Map<string, number>()
  for (const t of ctx.existing) existing.set(key(t), (existing.get(key(t)) ?? 0) + 1)
  const transactions: PlannedTransaction[] = []
  let skipped = 0
  for (const r of rows) {
    const t: PlannedTransaction =
      r.type === 'transfer'
        ? { type: 'transfer', amount: r.amount, accountId: accountId(r.account), toAccountId: accountId(r.toAccount), date: r.date }
        : { type: r.type, amount: r.amount, accountId: accountId(r.account), categoryId: categoryId(r.type, r.category), date: r.date }
    if (r.note) t.note = r.note
    const k = key(t)
    const left = existing.get(k) ?? 0
    if ((t.type === 'transfer' && t.toAccountId === t.accountId) || left > 0) {
      existing.set(k, left - 1)
      skipped++
      continue
    }
    transactions.push(t)
  }

  // Starting balance = wanted balance − what every movement on the account adds up to.
  const initialBalances: ImportPlan['initialBalances'] = []
  for (const [name, target] of Object.entries(ctx.targetBalances ?? {})) {
    const id = accountId(name)
    const net = [...ctx.existing, ...transactions].reduce((sum, t) => sum + effect(id, t), 0)
    const created = accounts.find((a) => a.id === id)
    if (created) created.initialBalance = target - net
    else initialBalances.push({ accountId: id, initialBalance: target - net })
  }
  return { accounts, categories, transactions, skipped, initialBalances }
}
