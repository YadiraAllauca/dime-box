import { format } from 'date-fns'
import { budgetStatus, type BudgetProgress } from './ledger'
import type { Minor, TempBudget, Transaction } from './types'

/**
 * Temporary budgets: a limit for an occasion over a date range, filled by the expenses
 * linked to it. Once the range has ended the budget is finished and read-only.
 */

export function isFinished(budget: Pick<TempBudget, 'endDate'>, now: number): boolean {
  return now > budget.endDate
}

export function isUpcoming(budget: Pick<TempBudget, 'startDate'>, now: number): boolean {
  return now < budget.startDate
}

export function inRange(budget: Pick<TempBudget, 'startDate' | 'endDate'>, date: number): boolean {
  return budget.startDate <= date && date <= budget.endDate
}

/** Whether an expense dated `date` may be newly linked to `budget`: the budget hasn't finished and the date falls in its range. */
export function canAssign(budget: Pick<TempBudget, 'startDate' | 'endDate'>, date: number, now: number): boolean {
  return !isFinished(budget, now) && inRange(budget, date)
}

export const formatRange = (b: Pick<TempBudget, 'startDate' | 'endDate'>) =>
  `${format(b.startDate, 'd MMM')} – ${format(b.endDate, 'd MMM yyyy')}`

/**
 * Why an expense can't keep or take this link, or `undefined` when it can.
 * `previousId` is the link the expense had before the edit: a link to a finished budget
 * that was already there is kept, so editing an old expense doesn't drop it from history.
 */
export function linkProblem(
  tx: Pick<Transaction, 'date' | 'tempBudgetId'>,
  budget: TempBudget | undefined,
  previousId: string | undefined,
  now: number,
): string | undefined {
  if (!tx.tempBudgetId) return undefined
  if (!budget) return 'That temporary budget no longer exists. Pick another one or none.'
  if (isFinished(budget, now)) {
    if (budget.id === previousId && inRange(budget, tx.date)) return undefined
    return `The ${budget.name} budget has finished, so no more expenses can go in it.`
  }
  if (!inRange(budget, tx.date)) return `The date is outside the ${budget.name} budget (${formatRange(budget)}). Change the date or remove the budget.`
  return undefined
}

export interface TempBudgetProgress extends Omit<BudgetProgress, 'budget'> {
  budget: TempBudget
}

/** Spent so far: the expenses linked to the budget, whatever their category. */
export function tempBudgetProgress(budget: TempBudget, txs: readonly Pick<Transaction, 'type' | 'amount' | 'tempBudgetId'>[]): TempBudgetProgress {
  let spent: Minor = 0
  for (const t of txs) if (t.type === 'expense' && t.tempBudgetId === budget.id) spent += t.amount
  const ratio = budget.limit > 0 ? spent / budget.limit : 0
  return { budget, spent, remaining: budget.limit - spent, ratio, status: budgetStatus(ratio) }
}

type Range = Pick<TempBudget, 'startDate' | 'endDate'>

/** Running and upcoming budgets (soonest start first), and finished ones (latest end first). `range` reads each item's budget. */
export function splitTempBudgets<T>(items: readonly T[], now: number, range: (item: T) => Range): { current: T[]; finished: T[] } {
  const current = items.filter((i) => !isFinished(range(i), now)).sort((a, b) => range(a).startDate - range(b).startDate)
  const finished = items.filter((i) => isFinished(range(i), now)).sort((a, b) => range(b).endDate - range(a).endDate)
  return { current, finished }
}

export interface TempBudgetAlert {
  key: string
  level: 'warning' | 'over'
  progress: TempBudgetProgress
}

/** Alert key: the whole range is one period. */
export const tempAlertKey = (id: string, level: TempBudgetAlert['level']) => `temp:${id}:${level}`

/**
 * Alerts for running temporary budgets that reached `warning` or `over` and haven't been
 * announced yet. Same rules as category budgets; finished budgets never alert.
 */
export function pendingTempBudgetAlerts(
  progress: readonly TempBudgetProgress[],
  sent: ReadonlySet<string>,
  now: number,
): { alerts: TempBudgetAlert[]; keys: string[] } {
  const alerts: TempBudgetAlert[] = []
  const keys: string[] = []
  for (const p of progress) {
    if (p.status === 'ok' || isFinished(p.budget, now)) continue
    const key = tempAlertKey(p.budget.id, p.status)
    if (sent.has(key)) continue
    keys.push(key)
    if (p.status === 'over' && !sent.has(tempAlertKey(p.budget.id, 'warning'))) keys.push(tempAlertKey(p.budget.id, 'warning'))
    alerts.push({ key, level: p.status, progress: p })
  }
  return { alerts, keys }
}
