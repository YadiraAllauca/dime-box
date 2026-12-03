import type { Account, Category } from '@/domain/types'
import { toSuggestion, type Classification } from './classifier'

const categories: Category[] = [
  { id: 'food', name: 'Food & Dining', kind: 'expense', icon: 'utensils', archived: false, createdAt: 0 },
  { id: 'salary', name: 'Salary', kind: 'income', icon: 'briefcase', archived: false, createdAt: 0 },
]
const accounts: Account[] = [
  { id: 'visa', name: 'Visa', kind: 'card', currency: 'USD', initialBalance: 0, mask: '7024', archived: false, createdAt: 0 },
]

const base: Classification = {
  is_transaction: true,
  type: 'expense',
  amount: '1,234.50',
  currency: 'usd',
  payee: 'Starbucks',
  category_id: 'food',
  account_id: 'visa',
  date: '2026-06-10T12:30:00Z',
  confidence: 0.92,
}

describe('toSuggestion', () => {
  it('parses amount to minor units and keeps known ids', () => {
    expect(toSuggestion(base, { categories, accounts })).toEqual({
      isTransaction: true,
      type: 'expense',
      amount: 123450,
      currency: 'USD',
      payee: 'Starbucks',
      categoryId: 'food',
      accountId: 'visa',
      date: Date.parse('2026-06-10T12:30:00Z'),
      confidence: 0.92,
    })
  })

  it('drops unknown ids and categories of the wrong kind', () => {
    const s = toSuggestion({ ...base, category_id: 'salary', account_id: 'ghost' }, { categories, accounts })
    expect(s.categoryId).toBeUndefined()
    expect(s.accountId).toBeUndefined()
  })

  it('is not a transaction without an amount', () => {
    expect(toSuggestion({ ...base, amount: '' }, { categories, accounts }).isTransaction).toBe(false)
  })
})
