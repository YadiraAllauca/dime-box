import { addMonths, differenceInCalendarMonths, endOfMonth, startOfMonth } from 'date-fns'
import type { Goal, Minor, Transaction } from './types'

/**
 * The monthly picture behind goals and the AI plan: averages over the last full months,
 * and how long each goal takes at that pace. Transfers never count: they move money, they don't spend it.
 */

export interface CategoryAverage {
  categoryId: string
  average: Minor
}

export interface MonthlyPicture {
  /** Full months averaged; 0 when there isn't a full month of history yet. */
  months: number
  from?: number
  to?: number
  income: Minor
  spending: Minor
  /** Income minus spending: what could go to goals each month. */
  left: Minor
  /** Part of spending that paid debts. */
  debtPayments: Minor
  /** Average spending per category, highest first. */
  byCategory: CategoryAverage[]
}

/**
 * Averages over the last `months` full calendar months, leaving out months before the first
 * movement so a new user isn't averaged against empty months.
 */
export function monthlyPicture(
  txs: readonly Pick<Transaction, 'type' | 'amount' | 'date' | 'categoryId' | 'debtId'>[],
  now: number,
  months = 3,
): MonthlyPicture {
  const flows = txs.filter((t) => t.type !== 'transfer')
  const first = flows.reduce((min, t) => Math.min(min, t.date), Infinity)
  const thisMonth = startOfMonth(now)
  const windows = Array.from({ length: months }, (_, i) => addMonths(thisMonth, -(i + 1)))
    .filter((start) => endOfMonth(start).getTime() >= first)
    .map((start) => ({ start: start.getTime(), end: endOfMonth(start).getTime() }))
  const empty: MonthlyPicture = { months: 0, income: 0, spending: 0, left: 0, debtPayments: 0, byCategory: [] }
  if (windows.length === 0) return empty

  const from = Math.min(...windows.map((w) => w.start))
  const to = Math.max(...windows.map((w) => w.end))
  let income = 0
  let spending = 0
  let debt = 0
  const byCategory = new Map<string, number>()
  for (const t of flows) {
    if (t.date < from || t.date > to) continue
    if (t.type === 'income') income += t.amount
    else {
      spending += t.amount
      if (t.debtId) debt += t.amount
      if (t.categoryId) byCategory.set(t.categoryId, (byCategory.get(t.categoryId) ?? 0) + t.amount)
    }
  }
  const n = windows.length
  const avg = (v: number) => Math.round(v / n)
  return {
    months: n,
    from,
    to,
    income: avg(income),
    spending: avg(spending),
    left: avg(income) - avg(spending),
    debtPayments: avg(debt),
    byCategory: [...byCategory].map(([categoryId, sum]) => ({ categoryId, average: avg(sum) })).sort((a, b) => b.average - a.average),
  }
}

export interface GoalForecast {
  saved: Minor
  remaining: Minor
  /** 0..1 */
  progress: number
  reached: boolean
  /** Months to reach it if everything left each month went to it; undefined when nothing is left. */
  monthsToGo?: number
  eta?: number
  /** With a target date: what has to be put aside each month to make it. */
  neededPerMonth?: Minor
  onTrack?: boolean
}

export function goalForecast(goal: Pick<Goal, 'target' | 'targetDate'>, balance: Minor, left: Minor, now: number): GoalForecast {
  const saved = Math.min(goal.target, Math.max(0, balance))
  const remaining = goal.target - saved
  const base = { saved, remaining, progress: goal.target > 0 ? saved / goal.target : 1, reached: remaining <= 0 }
  if (base.reached) return base
  const monthsToGo = left > 0 ? Math.ceil(remaining / left) : undefined
  const out: GoalForecast = { ...base, ...(monthsToGo !== undefined ? { monthsToGo, eta: addMonths(now, monthsToGo).getTime() } : {}) }
  if (goal.targetDate !== undefined) {
    const monthsUntil = Math.max(1, differenceInCalendarMonths(goal.targetDate, now))
    out.neededPerMonth = Math.ceil(remaining / monthsUntil)
    out.onTrack = left >= out.neededPerMonth
  }
  return out
}

/** How a category was spent over the averaged months: enough to tell a steady need from spending with room in it. */
export interface CategoryHistory {
  /** Total of each averaged month, oldest first. */
  monthly: Minor[]
  /** Number of expenses in the whole window. */
  purchases: number
  /** Median expense. */
  typical: Minor
  biggest: Minor
  /** Average per month that came from a schedule (rent, subscriptions, instalments): not open to trimming. */
  scheduled: Minor
}

/** Per expense category, the shape of its spending over the months `picture` averages. Empty without a full month. */
export function categoryHistory(
  txs: readonly Pick<Transaction, 'type' | 'amount' | 'date' | 'categoryId' | 'recurringId'>[],
  picture: Pick<MonthlyPicture, 'months' | 'from' | 'to'>,
): Map<string, CategoryHistory> {
  const out = new Map<string, CategoryHistory>()
  const { months, from, to } = picture
  if (months === 0 || from === undefined || to === undefined) return out
  const amounts = new Map<string, number[]>()
  const scheduled = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== 'expense' || !t.categoryId || t.date < from || t.date > to) continue
    let h = out.get(t.categoryId)
    if (!h) {
      h = { monthly: Array.from({ length: months }, () => 0), purchases: 0, typical: 0, biggest: 0, scheduled: 0 }
      out.set(t.categoryId, h)
      amounts.set(t.categoryId, [])
    }
    const month = Math.min(months - 1, Math.max(0, differenceInCalendarMonths(t.date, from)))
    h.monthly[month] = (h.monthly[month] ?? 0) + t.amount
    h.purchases += 1
    h.biggest = Math.max(h.biggest, t.amount)
    amounts.get(t.categoryId)!.push(t.amount)
    if (t.recurringId) scheduled.set(t.categoryId, (scheduled.get(t.categoryId) ?? 0) + t.amount)
  }
  for (const [id, h] of out) {
    const sorted = amounts.get(id)!.sort((a, b) => a - b)
    const mid = sorted.length >> 1
    h.typical = sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
    h.scheduled = Math.round((scheduled.get(id) ?? 0) / months)
  }
  return out
}
