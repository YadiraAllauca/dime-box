import type { Account, CaptureSuggestion, Category } from '@/domain/types'
import { autoDecision, fallbackAccount, NOTE_TRANSFER_RECORDED, otherCategoryIds, rowsMissingAccount, type NearbyTransaction } from './autoDecision'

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

describe('transfers between own accounts', () => {
  const noon = new Date(2026, 11, 3, 12).getTime()
  const accounts = [acc('checking'), acc('savings'), acc('cash'), { ...acc('euros'), currency: 'EUR' }]
  const tctx = { ...ctx, receivedAt: noon, accounts }
  const captured = (p: Partial<NearbyTransaction>): NearbyTransaction => ({ id: 't1', type: 'expense', amount: 10_000, accountId: 'checking', date: noon, source: 'capture', ...p })
  const income = (p: Partial<CaptureSuggestion> = {}) => s({ type: 'income', amount: 10_000, categoryId: 'salary', accountId: 'savings', payee: undefined, ...p })
  const expense = (p: Partial<CaptureSuggestion> = {}) => s({ amount: 10_000, accountId: 'checking', ...p })
  const transfer = { type: 'transfer' as const, amount: 10_000, accountId: 'checking', toAccountId: 'savings', date: noon }

  it('merges an income with the captured expense on another account', () => {
    expect(autoDecision(income(), { ...tctx, existing: [captured({})] })).toEqual({ action: 'merge', transactionId: 't1', input: transfer })
  })

  it('merges an expense with the captured income, keeping the direction and the earlier date', () => {
    const earlier = noon - 3_600_000
    const existing = [captured({ type: 'income', accountId: 'savings', date: earlier })]
    expect(autoDecision(expense(), { ...tctx, existing })).toEqual({ action: 'merge', transactionId: 't1', input: { ...transfer, date: earlier } })
  })

  it('needs the account named, a different account, the same currency and the same amount', () => {
    const saved = (d: ReturnType<typeof autoDecision>) => d.action === 'save'
    expect(saved(autoDecision(income({ accountId: undefined }), { ...tctx, existing: [captured({})] }))).toBe(true)
    expect(saved(autoDecision(income({ accountId: 'checking' }), { ...tctx, existing: [captured({})] }))).toBe(true)
    expect(saved(autoDecision(income({ accountId: 'euros' }), { ...tctx, existing: [captured({})] }))).toBe(true)
    expect(saved(autoDecision(income(), { ...tctx, existing: [captured({ amount: 10_040 })] }))).toBe(true)
    expect(saved(autoDecision(income(), { ...tctx, existing: [captured({ date: new Date(2026, 11, 6).getTime() })] }))).toBe(true)
  })

  it('never converts manual entries or ones tied to something else', () => {
    for (const p of [{ source: 'manual' as const }, { debtId: 'd' }, { loanId: 'l' }, { recurringId: 'r' }, { tempBudgetId: 'b' }]) {
      expect(autoDecision(income(), { ...tctx, existing: [captured(p)] }).action).toBe('save')
    }
  })

  it('ignores the other side of a transfer that is already recorded', () => {
    const existing = [{ ...transfer, id: 't1', source: 'capture' as const }]
    expect(autoDecision(income(), { ...tctx, existing })).toEqual({ action: 'dismiss', note: NOTE_TRANSFER_RECORDED })
    expect(autoDecision(expense(), { ...tctx, existing })).toEqual({ action: 'dismiss', note: NOTE_TRANSFER_RECORDED })
    // The transfer doesn't touch that side of the account: a separate movement.
    expect(autoDecision(income({ accountId: 'checking' }), { ...tctx, existing }).action).toBe('save')
    expect(autoDecision(expense({ accountId: 'cash' }), { ...tctx, existing }).action).toBe('save')
  })

  it('asks when no account is named and a transfer of that amount exists', () => {
    const existing = [{ ...transfer, id: 't1' }]
    expect(autoDecision(income({ accountId: undefined }), { ...tctx, existing })).toEqual({ action: 'review', reason: 'Possibly part of a transfer' })
  })

  it('handles a text that names both accounts', () => {
    const both = s({ type: 'transfer', amount: 10_000, categoryId: undefined, accountId: 'checking', toAccountId: 'savings' })
    expect(autoDecision(both, { ...tctx, existing: [{ ...transfer, id: 't1' }] })).toEqual({ action: 'dismiss', note: NOTE_TRANSFER_RECORDED })
    expect(autoDecision(both, { ...tctx, existing: [captured({})] })).toEqual({ action: 'merge', transactionId: 't1', input: transfer })
    expect(autoDecision(both, { ...tctx, existing: [captured({ type: 'income', accountId: 'savings' })] }).action).toBe('merge')
    // An expense on the destination is not a side of this transfer.
    expect(autoDecision(both, { ...tctx, existing: [captured({ accountId: 'savings' })] }).action).toBe('save')
    // Another transfer of the same amount between other accounts still looks like a duplicate.
    expect(autoDecision(both, { ...tctx, existing: [{ ...transfer, id: 't1', toAccountId: 'cash' }] })).toEqual({ action: 'review', reason: 'Possible duplicate' })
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

describe('rowsMissingAccount', () => {
  const none = s({ accountId: undefined })

  it('picks incomes and expenses without an active account', () => {
    const rows = [none, s({}), s({ accountId: 'old' }), s({ type: 'transfer', accountId: undefined }), s({ isTransaction: false, accountId: undefined })]
    expect([...rowsMissingAccount(rows, ctx.accounts)]).toEqual([0, 2])
  })

  it('is empty for a single movement or when there is only one account to choose', () => {
    expect(rowsMissingAccount([none], ctx.accounts).size).toBe(0)
    expect(rowsMissingAccount([none, s({ isTransaction: false })], ctx.accounts).size).toBe(0)
    expect(rowsMissingAccount([none, none], [acc('cash'), acc('old', true)]).size).toBe(0)
  })
})
