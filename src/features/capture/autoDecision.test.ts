import type { Account, CaptureSuggestion, Category } from '@/domain/types'
import { autoDecision, fallbackAccount, otherCategoryIds } from './autoDecision'

const acc = (id: string, archived = false): Account => ({ id, name: id, kind: 'card', currency: 'USD', initialBalance: 0, archived, createdAt: 0 })
const cat = (id: string, kind: Category['kind']): Category => ({ id, name: id, kind, icon: 'x', archived: false, createdAt: 0 })
const ctx = {
  receivedAt: 1_000,
  accounts: [acc('cash'), acc('visa'), acc('old', true)],
  categories: [cat('subs', 'expense'), cat('salary', 'income')],
  defaultAccountId: 'visa',
}
const s = (p: Partial<CaptureSuggestion>): CaptureSuggestion => ({
  isTransaction: true,
  type: 'expense',
  amount: 2_499,
  categoryId: 'subs',
  accountId: 'cash',
  payee: 'Megogo',
  confidence: 0.95,
  ...p,
})

describe('autoDecision', () => {
  it('saves a confident expense with its own account and date fallback', () => {
    expect(autoDecision(s({}), ctx)).toEqual({
      action: 'save',
      input: { type: 'expense', amount: 2_499, accountId: 'cash', categoryId: 'subs', payee: 'Megogo', date: 1_000 },
    })
  })

  it('falls back to the default account, then the first active one', () => {
    const d1 = autoDecision(s({ accountId: undefined }), ctx)
    expect(d1.action === 'save' && d1.input.accountId).toBe('visa')
    const d2 = autoDecision(s({ accountId: 'old' }), { ...ctx, defaultAccountId: 'old' })
    expect(d2.action === 'save' && d2.input.accountId).toBe('cash')
  })

  it('sends unclear items to review', () => {
    expect(autoDecision(s({ confidence: 0.6 }), ctx).action).toBe('review')
    expect(autoDecision(s({ categoryId: undefined }), ctx).action).toBe('review')
    expect(autoDecision(s({ categoryId: 'salary' }), ctx).action).toBe('review') // kind mismatch
    expect(autoDecision(s({}), { ...ctx, accounts: [] }).action).toBe('review')
  })

  it('dismisses confident non-transactions only', () => {
    expect(autoDecision(s({ isTransaction: false, confidence: 0.95 }), ctx).action).toBe('dismiss')
    expect(autoDecision(s({ isTransaction: false, confidence: 0.7 }), ctx).action).toBe('review')
  })

  it('sends possible duplicates to review', () => {
    const day = new Date(2026, 11, 3, 9).getTime()
    const at = (h: number) => new Date(2026, 11, 3, h).getTime()
    const existing = [{ type: 'expense' as const, amount: 2_499, date: at(20) }]
    expect(autoDecision(s({ date: day }), { ...ctx, existing })).toEqual({ action: 'review', reason: 'Possible duplicate' })
    expect(autoDecision(s({ date: day, amount: 2_500 }), { ...ctx, existing }).action).toBe('save')
    expect(autoDecision(s({ date: new Date(2026, 11, 6).getTime() }), { ...ctx, existing }).action).toBe('save')
  })

  it('saves confident transfers between two different active accounts', () => {
    expect(autoDecision(s({ type: 'transfer', categoryId: undefined, accountId: 'cash', toAccountId: 'visa' }), ctx)).toEqual({
      action: 'save',
      input: { type: 'transfer', amount: 2_499, accountId: 'cash', toAccountId: 'visa', date: 1_000 },
    })
    expect(autoDecision(s({ type: 'transfer', accountId: 'cash' }), ctx).action).toBe('review')
    expect(autoDecision(s({ type: 'transfer', accountId: 'cash', toAccountId: 'cash' }), ctx).action).toBe('review')
    expect(autoDecision(s({ type: 'transfer', accountId: 'cash', toAccountId: 'old' }), ctx).action).toBe('review')
  })

  it('falls back to the Other category of the same kind', () => {
    const withOther = { ...ctx, categories: [...ctx.categories, cat('other-exp', 'expense')], fallbackCategoryIds: { expense: 'other-exp' } }
    const d = autoDecision(s({ categoryId: undefined }), withOther)
    expect(d.action === 'save' && d.input.type !== 'transfer' && d.input.categoryId).toBe('other-exp')
    // An income never lands in an expense fallback.
    expect(autoDecision(s({ type: 'income', categoryId: undefined }), withOther)).toEqual({ action: 'review', reason: 'No category' })
  })

  it('finds Other categories by name', () => {
    const named = (id: string, name: string, kind: Category['kind']): Category => ({ ...cat(id, kind), name })
    expect(otherCategoryIds([named('a', 'Other Expense', 'expense'), named('b', 'Other Income', 'income'), named('c', 'Others?', 'expense')])).toEqual({ expense: 'a', income: 'b' })
  })
})

describe('fallbackAccount', () => {
  const a = (id: string, kind: Account['kind'], createdAt: number, archived = false): Account => ({ ...acc(id, archived), kind, createdAt })

  it('prefers the oldest active cash account, whatever the id order', () => {
    expect(fallbackAccount([a('zz-visa', 'card', 1), a('aa-savings', 'savings', 2), a('mm-cash', 'cash', 3)])?.id).toBe('mm-cash')
    expect(fallbackAccount([a('c2', 'cash', 5), a('c1', 'cash', 4, true), a('c3', 'cash', 9)])?.id).toBe('c2')
  })

  it('falls back to the oldest active account without cash', () => {
    expect(fallbackAccount([a('b', 'card', 7), a('a', 'savings', 3)])?.id).toBe('a')
    expect(fallbackAccount([a('x', 'cash', 1, true)])).toBeUndefined()
  })

  it('is used when the capture names no account and no default is set', () => {
    const accounts = [a('zz-visa', 'card', 1), a('mm-cash', 'cash', 2)]
    const d = autoDecision(s({ accountId: undefined }), { ...ctx, accounts, defaultAccountId: undefined })
    expect(d.action === 'save' && d.input.accountId).toBe('mm-cash')
  })
})
