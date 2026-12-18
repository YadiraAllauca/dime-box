import { describe, expect, it } from 'vitest'
import { activeFilterCount, amountHistogram, amountSteps, applyTxFilter, countBy, NO_FILTER, type TxFilter } from './txFilter'
import type { Transaction } from './types'

const now = new Date(2026, 11, 17, 12).getTime()
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime()

const tx = (id: string, p: Partial<Transaction> = {}): Transaction => ({
  id,
  type: 'expense',
  amount: 1_000,
  accountId: 'cash',
  categoryId: 'food',
  date: at(2026, 12, 10),
  source: 'manual',
  createdAt: 0,
  updatedAt: 0,
  ...p,
})

const txs = [
  tx('dec', { amount: 500 }),
  tx('nov', { date: at(2026, 11, 3), amount: 2_500, categoryId: 'fuel', accountId: 'bank' }),
  tx('sep', { date: at(2026, 9, 30), amount: 10_000, source: 'capture' }),
  tx('jan', { date: at(2026, 1, 5), amount: 120_000, categoryId: 'rent', accountId: 'bank' }),
  tx('old', { date: at(2025, 6, 1), amount: 700 }),
  tx('move', { type: 'transfer', amount: 4_000, accountId: 'bank', toAccountId: 'cash', categoryId: undefined, date: at(2026, 12, 1) }),
]

const ids = (f: Partial<TxFilter>) => applyTxFilter(txs, { ...NO_FILTER, ...f }, now).map((t) => t.id)

describe('applyTxFilter', () => {
  it('keeps everything, newest first, with no filter', () => {
    expect(ids({})).toEqual(['dec', 'move', 'nov', 'sep', 'jan', 'old'])
  })

  it('narrows by period preset', () => {
    expect(ids({ period: 'month' })).toEqual(['dec', 'move'])
    expect(ids({ period: '3m' })).toEqual(['dec', 'move', 'nov'])
    expect(ids({ period: 'year' })).toEqual(['dec', 'move', 'nov', 'sep', 'jan'])
  })

  it('narrows by a custom range, open on either side', () => {
    expect(ids({ period: 'custom', from: at(2026, 9, 1), to: at(2026, 11, 30) })).toEqual(['nov', 'sep'])
    expect(ids({ period: 'custom', to: at(2026, 1, 31) })).toEqual(['jan', 'old'])
  })

  it('narrows by categories, which leaves transfers out', () => {
    expect(ids({ categoryIds: ['fuel', 'rent'] })).toEqual(['nov', 'jan'])
  })

  it('matches an account on either side of a transfer', () => {
    expect(ids({ accountIds: ['bank'] })).toEqual(['move', 'nov', 'jan'])
    expect(ids({ accountIds: ['cash'] })).toEqual(['dec', 'move', 'sep', 'old'])
  })

  it('narrows by amount, bounds included', () => {
    expect(ids({ amountMin: 700, amountMax: 4_000 })).toEqual(['move', 'nov', 'old'])
    expect(ids({ amountMin: 10_000 })).toEqual(['sep', 'jan'])
  })

  it('keeps only captured transactions', () => {
    expect(ids({ capturedOnly: true })).toEqual(['sep'])
  })

  it('sorts by date or amount', () => {
    expect(ids({ sort: 'oldest' })[0]).toBe('old')
    expect(ids({ sort: 'highest' }).slice(0, 2)).toEqual(['jan', 'sep'])
    expect(ids({ sort: 'lowest' }).slice(0, 2)).toEqual(['dec', 'old'])
  })

  it('does not reorder the list it was given', () => {
    const before = txs.map((t) => t.id)
    ids({ sort: 'lowest' })
    expect(txs.map((t) => t.id)).toEqual(before)
  })
})

describe('activeFilterCount', () => {
  it('counts each kind of filter once and ignores the sort', () => {
    expect(activeFilterCount(NO_FILTER)).toBe(0)
    expect(activeFilterCount({ ...NO_FILTER, sort: 'highest' })).toBe(0)
    expect(activeFilterCount({ ...NO_FILTER, period: 'custom' })).toBe(0)
    expect(activeFilterCount({ ...NO_FILTER, period: 'month', categoryIds: ['a', 'b'], accountIds: ['c'], amountMin: 1, amountMax: 2, capturedOnly: true })).toBe(5)
  })
})

describe('amountSteps', () => {
  it('is empty without amounts', () => {
    expect(amountSteps([])).toEqual([])
  })

  it('spans the amounts with round stops', () => {
    expect(amountSteps([500, 2_500, 12_000])).toEqual([500, 750, 1_000, 1_500, 2_000, 3_000, 5_000, 7_500, 10_000, 15_000])
  })

  it('starts at zero for tiny amounts and always has two stops', () => {
    expect(amountSteps([3, 12])).toEqual([0, 10, 15])
    expect(amountSteps([1_000])).toEqual([1_000, 1_500])
  })
})

describe('amountHistogram', () => {
  it('counts amounts between neighbouring steps', () => {
    const steps = [500, 750, 1_000, 1_500]
    expect(amountHistogram([500, 600, 750, 1_200, 1_500], steps)).toEqual([2, 1, 2])
  })
})

describe('countBy', () => {
  it('counts a transfer once per account', () => {
    const counts = countBy(txs, (t) => [t.accountId, t.toAccountId])
    expect(counts.get('bank')).toBe(3)
    expect(counts.get('cash')).toBe(4)
  })
})
