import type { Account, Category } from '@/domain/types'
import { parseModelDate, textPrompt, toSuggestion, type Classification } from './classifier'

const categories: Category[] = [
  { id: 'food', name: 'Food & Dining', kind: 'expense', icon: 'utensils', archived: false, createdAt: 0 },
  { id: 'salary', name: 'Salary', kind: 'income', icon: 'briefcase', archived: false, createdAt: 0 },
]
const accounts: Account[] = [
  { id: 'visa', name: 'Visa', kind: 'card', currency: 'USD', initialBalance: 0, mask: '7024', archived: false, createdAt: 0 },
  { id: 'savings', name: 'Savings', kind: 'savings', currency: 'USD', initialBalance: 0, archived: false, createdAt: 0 },
]

const base: Classification = {
  is_transaction: true,
  type: 'expense',
  amount: '1,234.50',
  currency: 'usd',
  payee: 'Starbucks',
  category_id: 'food',
  account_id: 'visa',
  to_account_id: '',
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

describe('textPrompt', () => {
  it('says who sent the text when known', () => {
    expect(textPrompt({ text: 'Recibiste $5,00', sender: 'alerts@bank.test' }, 'Today')).toBe('Today\nSent by: alerts@bank.test\nCaptured text:\n"""\nRecibiste $5,00\n"""')
    expect(textPrompt({ text: 'taxi 12' }, 'Today')).not.toContain('Sent by')
  })
})

describe('parseModelDate', () => {
  it('reads date-only values as the local calendar day', () => {
    const d = new Date(parseModelDate('2026-12-02'))
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 2])
  })

  it('keeps full date-times and rejects empty values', () => {
    expect(parseModelDate('2026-12-02T10:00:00Z')).toBe(Date.UTC(2026, 11, 2, 10))
    expect(parseModelDate('')).toBeNaN()
  })
})

describe('toSuggestion transfers', () => {
  it('keeps a distinct destination account only for transfers', () => {
    const t = { ...base, type: 'transfer' as const, category_id: '', to_account_id: 'savings' }
    expect(toSuggestion(t, { categories, accounts }).toAccountId).toBe('savings')
    expect(toSuggestion({ ...t, to_account_id: 'visa' }, { categories, accounts }).toAccountId).toBeUndefined()
    expect(toSuggestion({ ...base, to_account_id: 'savings' }, { categories, accounts }).toAccountId).toBeUndefined()
  })
})
