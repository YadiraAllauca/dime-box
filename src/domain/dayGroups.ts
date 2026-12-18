import { format, isSameDay, isSameYear, startOfDay, subDays } from 'date-fns'
import type { Minor, Transaction } from './types'

export interface DayGroup<T> {
  /** Start of the day, epoch ms. */
  day: number
  txs: T[]
  /** Income minus expenses of the day, minor units. Transfers add nothing. */
  net: Minor
  /** False when the day has no income and no expense, so there is no total to show. */
  hasNet: boolean
}

/**
 * Groups transactions by calendar day, keeping the input order of days and of rows within a day.
 * With `runs`, only neighbouring rows of the same day share a group, so a list that isn't in date
 * order (sorted by amount) keeps its order; a day can then appear more than once.
 */
export function groupByDay<T extends Pick<Transaction, 'date' | 'type' | 'amount'>>(txs: readonly T[], runs = false): DayGroup<T>[] {
  const byDay = new Map<number, DayGroup<T>>()
  const out: DayGroup<T>[] = []
  for (const t of txs) {
    const day = startOfDay(t.date).getTime()
    let group = runs ? (out.at(-1)?.day === day ? out.at(-1) : undefined) : byDay.get(day)
    if (!group) {
      group = { day, txs: [], net: 0, hasNet: false }
      byDay.set(day, group)
      out.push(group)
    }
    group.txs.push(t)
    if (t.type === 'income') group.net += t.amount
    if (t.type === 'expense') group.net -= t.amount
    if (t.type !== 'transfer') group.hasNet = true
  }
  return out
}

/** "Today", "Yesterday", or a short date with the weekday; the year only when it isn't the current one. */
export function dayLabel(day: Date | number, now: Date | number = Date.now()): string {
  if (isSameDay(day, now)) return 'Today'
  if (isSameDay(day, subDays(now, 1))) return 'Yesterday'
  return format(day, isSameYear(day, now) ? 'EEE, d MMM' : 'EEE, d MMM yyyy')
}
