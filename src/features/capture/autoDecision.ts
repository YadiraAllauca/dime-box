import { differenceInCalendarDays } from 'date-fns'
import type { Account, CaptureSuggestion, Category, Transaction } from '@/domain/types'

export const AUTO_SAVE_MIN_CONFIDENCE = 0.8
export const AUTO_DISMISS_MIN_CONFIDENCE = 0.9

export type AutoSaveInput =
  | { type: 'income' | 'expense'; amount: number; accountId: string; categoryId: string; payee?: string; date: number }
  | { type: 'transfer'; amount: number; accountId: string; toAccountId: string; date: number }

export type AutoDecision =
  | { action: 'save'; input: AutoSaveInput }
  | { action: 'dismiss' }
  | { action: 'review'; reason: string }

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
    /** Nearby transactions, for the duplicate guard. */
    existing?: readonly Pick<Transaction, 'type' | 'amount' | 'date'>[]
  },
): AutoDecision {
  if (!s.isTransaction) {
    return s.confidence >= AUTO_DISMISS_MIN_CONFIDENCE ? { action: 'dismiss' } : { action: 'review', reason: 'Unsure if this is a transaction' }
  }
  if (s.confidence < AUTO_SAVE_MIN_CONFIDENCE) return { action: 'review', reason: 'Low confidence' }
  if (!(s.amount > 0)) return { action: 'review', reason: 'No amount' }

  const active = ctx.accounts.filter((a) => !a.archived)
  const date = s.date ?? ctx.receivedAt
  const duplicate = ctx.existing?.some(
    (t) => t.type === s.type && t.amount === s.amount && Math.abs(differenceInCalendarDays(t.date, date)) <= 1,
  )

  if (s.type === 'transfer') {
    const from = active.find((a) => a.id === s.accountId)
    const to = active.find((a) => a.id === s.toAccountId)
    if (!from || !to || from.id === to.id) return { action: 'review', reason: 'Transfers need both accounts' }
    if (duplicate) return { action: 'review', reason: 'Possible duplicate' }
    return { action: 'save', input: { type: 'transfer', amount: s.amount, accountId: from.id, toAccountId: to.id, date } }
  }

  const usable = (id: string | undefined) => (id ? ctx.categories.find((c) => c.id === id && !c.archived && c.kind === s.type) : undefined)
  const category = usable(s.categoryId) ?? usable(ctx.fallbackCategoryIds?.[s.type])
  if (!category) return { action: 'review', reason: 'No category' }

  const account =
    active.find((a) => a.id === s.accountId) ??
    active.find((a) => a.id === ctx.defaultAccountId) ??
    fallbackAccount(ctx.accounts)
  if (!account) return { action: 'review', reason: 'No account' }

  if (duplicate) return { action: 'review', reason: 'Possible duplicate' }

  return {
    action: 'save',
    input: {
      type: s.type,
      amount: s.amount,
      accountId: account.id,
      categoryId: category.id,
      ...(s.payee ? { payee: s.payee } : {}),
      date,
    },
  }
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
