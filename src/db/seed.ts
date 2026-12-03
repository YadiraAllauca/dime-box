import type { Category, CategoryKind } from '@/domain/types'
import type { CategoryColor } from '@/ui/categoryColors'

/** Common starter categories. Users can rename, archive or add their own. */
const EXPENSE: Array<[name: string, icon: string, color: CategoryColor]> = [
  ['Food & Dining', 'utensils', 'green'],
  ['Groceries', 'shopping-cart', 'mint'],
  ['Transport', 'bus', 'blue'],
  ['Fuel', 'fuel', 'peach'],
  ['Housing & Rent', 'home', 'sand'],
  ['Utilities', 'zap', 'gold'],
  ['Phone & Internet', 'wifi', 'blue'],
  ['Health', 'heart-pulse', 'pink'],
  ['Shopping', 'shopping-bag', 'gold'],
  ['Entertainment', 'clapperboard', 'lilac'],
  ['Subscriptions', 'calendar-sync', 'lilac'],
  ['Education', 'graduation-cap', 'blue'],
  ['Travel', 'plane', 'mint'],
  ['Personal Care', 'sparkles', 'pink'],
  ['Gifts & Donations', 'gift', 'peach'],
  ['Pets', 'paw-print', 'sand'],
  ['Taxes & Fees', 'landmark', 'sand'],
  ['Debt Payments', 'credit-card', 'peach'],
  ['Other Expense', 'circle-ellipsis', 'sand'],
]

const INCOME: Array<[name: string, icon: string, color: CategoryColor]> = [
  ['Salary', 'briefcase', 'green'],
  ['Freelance', 'laptop', 'blue'],
  ['Business', 'store', 'gold'],
  ['Investments', 'trending-up', 'mint'],
  ['Gifts Received', 'gift', 'pink'],
  ['Refunds', 'undo-2', 'lilac'],
  ['Other Income', 'circle-ellipsis', 'sand'],
]

export function defaultCategories(now: number): Category[] {
  // createdAt is offset by position so lists keep this curated order.
  const make = (kind: CategoryKind, offset: number) => ([name, icon, color]: [string, string, CategoryColor], i: number): Category => ({
    id: crypto.randomUUID(),
    name,
    kind,
    icon,
    color,
    archived: false,
    createdAt: now + offset + i,
  })
  return [...EXPENSE.map(make('expense', 0)), ...INCOME.map(make('income', EXPENSE.length))]
}
