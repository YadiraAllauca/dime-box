import { differenceInCalendarDays } from 'date-fns'
import type { Account, CaptureSuggestion, Category, Transaction } from '@/domain/types'

export const AUTO_SAVE_MIN_CONFIDENCE = 0.8
export const AUTO_DISMISS_MIN_CONFIDENCE = 0.9

export type AutoSaveInput =
  | { type: 'income' | 'expense'; amount: number; accountId: string; categoryId: string; payee?: string; date: number }
  | TransferInput

export interface TransferInput {
  type: 'transfer'
  amount: number
  accountId: string
  toAccountId: string
  date: number
}

export type AutoDecision =
  | { action: 'save'; input: AutoSaveInput }
  /** `note` says why when it is not simply "not a transaction". */
  | { action: 'dismiss'; note?: string }
  /** Turn an already recorded income or expense into this transfer instead of adding a transaction. */
  | { action: 'merge'; transactionId: string; input: TransferInput }
  | { action: 'review'; reason: string }

export const NOTE_TRANSFER_RECORDED = 'Already recorded as a transfer'
export const NOTE_MERGED = 'Merged into a transfer'

/** A nearby transaction. Only `type`, `amount` and `date` are needed for the duplicate guard; the rest feeds the transfer rules. */
export type NearbyTransaction = Pick<Transaction, 'type' | 'amount' | 'date'> &
  Partial<Pick<Transaction, 'id' | 'accountId' | 'toAccountId' | 'source' | 'debtId' | 'loanId' | 'recurringId' | 'tempBudgetId'>>

/** Only captured transactions that nothing else depends on may be turned into a transfer. */
const convertible = (t: NearbyTransaction): t is NearbyTransaction & { id: string; accountId: string } =>
  Boolean(t.id && t.accountId) && t.source === 'capture' && !t.debtId && !t.loanId && !t.recurringId && !t.tempBudgetId

/** Decide what to do with a classified capture when auto-save is on. Pure. */
export function autoDecision(
  s: CaptureSuggestion,
  ctx: {
    receivedAt: number
    accounts: readonly Account[]
    categories: readonly Category[]
    defaultAccountId?: string | undefined
    /** "Other" category per kind, used when none was identified. */
    fallbackCategoryIds?: Partial<Record<'income' | 'expense', string>>
    /** Nearby transactions, for the duplicate guard and the transfer rules. */
    existing?: readonly NearbyTransaction[]
  },
): AutoDecision {
  if (!s.isTransaction) {
    return s.confidence >= AUTO_DISMISS_MIN_CONFIDENCE ? { action: 'dismiss' } : { action: 'review', reason: 'Unsure if this is a transaction' }
  }
  if (s.confidence < AUTO_SAVE_MIN_CONFIDENCE) return { action: 'review', reason: 'Low confidence' }
  if (!(s.amount > 0)) return { action: 'review', reason: 'No amount' }

  const active = ctx.accounts.filter((a) => !a.archived)
  const date = s.date ?? ctx.receivedAt
  // Same amount within a day: the window for duplicates and for the two sides of a transfer.
  const matching = (ctx.existing ?? []).filter((t) => t.amount === s.amount && Math.abs(differenceInCalendarDays(t.date, date)) <= 1)
  const duplicate = matching.some((t) => t.type === s.type)

  if (s.type === 'transfer') {
    const from = active.find((a) => a.id === s.accountId)
    const to = active.find((a) => a.id === s.toAccountId)
    if (!from || !to || from.id === to.id) return { action: 'review', reason: 'Transfers need both accounts' }
    if (matching.some((t) => t.type === 'transfer' && t.accountId === from.id && t.toAccountId === to.id)) {
      return { action: 'dismiss', note: NOTE_TRANSFER_RECORDED }
    }
    // One side was captured first as a plain expense or income.
    const side = matching
      .filter(convertible)
      .find((t) => (t.type === 'expense' && t.accountId === from.id) || (t.type === 'income' && t.accountId === to.id))
    if (side) {
      return { action: 'merge', transactionId: side.id, input: { type: 'transfer', amount: s.amount, accountId: from.id, toAccountId: to.id, date: Math.min(date, side.date) } }
    }
    if (duplicate) return { action: 'review', reason: 'Possible duplicate' }
    return { action: 'save', input: { type: 'transfer', amount: s.amount, accountId: from.id, toAccountId: to.id, date } }
  }

  const type = s.type
  const named = active.find((a) => a.id === s.accountId)
  const transfers = matching.filter((t) => t.type === 'transfer')
  if (named) {
    // The other bank's notification for a transfer that is already recorded.
    if (transfers.some((t) => (type === 'income' ? t.toAccountId : t.accountId) === named.id)) {
      return { action: 'dismiss', note: NOTE_TRANSFER_RECORDED }
    }
    // The opposite movement on another own account: together they are one transfer.
    const other = matching.filter(convertible).find((t) => {
      if (t.type === 'transfer' || t.type === type || t.accountId === named.id) return false
      return active.find((a) => a.id === t.accountId)?.currency === named.currency
    })
    if (other) {
      const [accountId, toAccountId] = type === 'income' ? [other.accountId, named.id] : [named.id, other.accountId]
      return { action: 'merge', transactionId: other.id, input: { type: 'transfer', amount: s.amount, accountId, toAccountId, date: Math.min(date, other.date) } }
    }
  } else if (transfers.length > 0) {
    return { action: 'review', reason: 'Possibly part of a transfer' }
  }

  const usable = (id: string | undefined) => (id ? ctx.categories.find((c) => c.id === id && !c.archived && c.kind === type) : undefined)
  const category = usable(s.categoryId) ?? usable(ctx.fallbackCategoryIds?.[type])
  if (!category) return { action: 'review', reason: 'No category' }

  const account = named ?? active.find((a) => a.id === ctx.defaultAccountId) ?? fallbackAccount(ctx.accounts)
  if (!account) return { action: 'review', reason: 'No account' }

  if (duplicate) return { action: 'review', reason: 'Possible duplicate' }

  return {
    action: 'save',
    input: {
      type,
      amount: s.amount,
      accountId: account.id,
      categoryId: category.id,
      ...(s.payee ? { payee: s.payee } : {}),
      date,
    },
  }
}

/**
 * Positions of the movements in an image to ask the account for before saving: a bank's list
 * rarely says whose it is. A single movement uses the default account instead. Pure.
 */
export function rowsMissingAccount(rows: readonly CaptureSuggestion[], accounts: readonly Account[]): Set<number> {
  const active = new Set(accounts.filter((a) => !a.archived).map((a) => a.id))
  if (active.size < 2 || rows.filter((s) => s.isTransaction).length < 2) return new Set()
  return new Set(rows.flatMap((s, i) => (s.isTransaction && s.type !== 'transfer' && !(s.accountId && active.has(s.accountId)) ? [i] : [])))
}

/** The active "Other …" category of each kind, by name (seeded as "Other Expense" / "Other Income"). */
export function otherCategoryIds(categories: readonly Category[]): Partial<Record<'income' | 'expense', string>> {
  const pick = (kind: 'income' | 'expense') =>
    categories.find((c) => c.kind === kind && !c.archived && /^other\b/i.test(c.name.trim()))?.id
  return { income: pick('income'), expense: pick('expense') }
}

/** Account for captures that name none and have no default set: the oldest cash account, else the oldest account. */
export function fallbackAccount<A extends Pick<Account, 'kind' | 'archived' | 'createdAt'>>(accounts: readonly A[]): A | undefined {
  const active = accounts.filter((a) => !a.archived).sort((a, b) => a.createdAt - b.createdAt)
  return active.find((a) => a.kind === 'cash') ?? active[0]
}
