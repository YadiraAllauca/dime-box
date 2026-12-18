import { startOfMonth, startOfYear, subMonths } from 'date-fns'
import type { Minor, Transaction } from './types'

export type PeriodPreset = 'any' | 'month' | '3m' | 'year' | 'custom'
export type TxSort = 'newest' | 'oldest' | 'highest' | 'lowest'

/** What the filter sheet can narrow the transaction list by. Empty lists and absent bounds mean "any". */
export interface TxFilter {
  period: PeriodPreset
  /** Bounds of a `custom` period, epoch ms. Either can be left open. */
  from?: number | undefined
  to?: number | undefined
  categoryIds: readonly string[]
  accountIds: readonly string[]
  amountMin?: Minor | undefined
  amountMax?: Minor | undefined
  /** Only transactions that came from a captured message. */
  capturedOnly: boolean
  sort: TxSort
}

export const NO_FILTER: TxFilter = { period: 'any', categoryIds: [], accountIds: [], capturedOnly: false, sort: 'newest' }

/** The dates a filter's period covers; an absent bound is open. */
export function filterRange(f: Pick<TxFilter, 'period' | 'from' | 'to'>, now: number): { start?: number | undefined; end?: number | undefined } {
  switch (f.period) {
    case 'month':
      return { start: startOfMonth(now).getTime() }
    case '3m':
      return { start: startOfMonth(subMonths(now, 2)).getTime() }
    case 'year':
      return { start: startOfYear(now).getTime() }
    case 'custom':
      return { start: f.from, end: f.to }
    default:
      return {}
  }
}

/** How many filters are set. The sort order is not a filter. */
export function activeFilterCount(f: TxFilter): number {
  const period = f.period === 'custom' ? f.from !== undefined || f.to !== undefined : f.period !== 'any'
  const amount = f.amountMin !== undefined || f.amountMax !== undefined
  return [period, f.categoryIds.length > 0, f.accountIds.length > 0, amount, f.capturedOnly].filter(Boolean).length
}

type Filterable = Pick<Transaction, 'date' | 'amount' | 'accountId' | 'toAccountId' | 'categoryId' | 'source'>

/** The transactions a filter keeps, in its sort order. A transfer matches an account on either side. */
export function applyTxFilter<T extends Filterable>(txs: readonly T[], f: TxFilter, now: number): T[] {
  const { start, end } = filterRange(f, now)
  const categories = new Set(f.categoryIds)
  const accounts = new Set(f.accountIds)
  const kept = txs.filter((t) => {
    if (start !== undefined && t.date < start) return false
    if (end !== undefined && t.date > end) return false
    if (categories.size > 0 && !(t.categoryId && categories.has(t.categoryId))) return false
    if (accounts.size > 0 && !accounts.has(t.accountId) && !(t.toAccountId && accounts.has(t.toAccountId))) return false
    if (f.amountMin !== undefined && t.amount < f.amountMin) return false
    if (f.amountMax !== undefined && t.amount > f.amountMax) return false
    if (f.capturedOnly && t.source !== 'capture') return false
    return true
  })
  switch (f.sort) {
    case 'oldest':
      return kept.sort((a, b) => a.date - b.date)
    case 'highest':
      return kept.sort((a, b) => b.amount - a.amount || b.date - a.date)
    case 'lowest':
      return kept.sort((a, b) => a.amount - b.amount || b.date - a.date)
    default:
      return kept.sort((a, b) => b.date - a.date)
  }
}

/** Round stops within each power of ten: 10, 15, 20, 30, 50, 75, 100, 150… */
const STOPS = [10, 15, 20, 30, 50, 75]

/**
 * Round amounts (minor units, ascending) that span the given ones: the stops of the amount slider.
 * They grow by ratio, not by a fixed step, so a $5 coffee and a $1,200 rent both get room.
 * Empty when there are no amounts.
 */
export function amountSteps(amounts: readonly Minor[]): Minor[] {
  if (amounts.length === 0) return []
  let min = Infinity
  let max = 0
  for (const a of amounts) {
    if (a < min) min = a
    if (a > max) max = a
  }
  const steps: Minor[] = [0]
  for (let scale = 1; ; scale *= 10) {
    for (const s of STOPS) {
      const v = s * scale
      // Drop the stops below the smallest amount, keeping the last one at or under it.
      if (v <= min) steps[0] = v
      else steps.push(v)
      if (v >= max && steps.length > 1) return steps
    }
  }
}

/** How many amounts fall between each pair of neighbouring steps (the last pair includes its upper end). */
export function amountHistogram(amounts: readonly Minor[], steps: readonly Minor[]): number[] {
  const counts = Array.from({ length: Math.max(steps.length - 1, 0) }, () => 0)
  for (const a of amounts) {
    let i = counts.length - 1
    while (i > 0 && a < steps[i]!) i--
    if (i >= 0) counts[i]! += 1
  }
  return counts
}

/** How many of the transactions use each id that `ids` returns for them. */
export function countBy<T>(txs: readonly T[], ids: (t: T) => ReadonlyArray<string | undefined>): Map<string, number> {
  const counts = new Map<string, number>()
  for (const t of txs) {
    for (const id of new Set(ids(t))) {
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
  }
  return counts
}
