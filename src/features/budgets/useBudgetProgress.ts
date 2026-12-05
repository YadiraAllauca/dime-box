import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { budgetProgress, yearPeriod, type BudgetProgress } from '@/domain/ledger'
import { tempBudgetProgress, type TempBudgetProgress } from '@/domain/tempBudgets'

const EMPTY: BudgetProgress[] = []

/** Progress of every budget for the current period, most used first. `undefined` while loading. */
export function useBudgetProgressOrLoading(): BudgetProgress[] | undefined {
  return useLiveQuery(async () => {
    const now = Date.now()
    const y = yearPeriod(now)
    const [budgets, txs] = await Promise.all([
      db.budgets.toArray(),
      db.transactions.where('date').between(y.start, y.end, true, true).toArray(),
    ])
    return budgets.map((b) => budgetProgress(b, txs, now)).sort((a, b) => b.ratio - a.ratio)
  }, [])
}

export function useBudgetProgress(): BudgetProgress[] {
  return useBudgetProgressOrLoading() ?? EMPTY
}

/** Progress of every temporary budget, finished ones included. `undefined` while loading. */
export function useTempBudgetProgressOrLoading(): TempBudgetProgress[] | undefined {
  return useLiveQuery(async () => {
    const budgets = await db.tempBudgets.toArray()
    if (budgets.length === 0) return []
    const txs = await db.transactions.where('tempBudgetId').anyOf(budgets.map((b) => b.id)).toArray()
    return budgets.map((b) => tempBudgetProgress(b, txs))
  }, [])
}

const EMPTY_TEMP: TempBudgetProgress[] = []

export function useTempBudgetProgress(): TempBudgetProgress[] {
  return useTempBudgetProgressOrLoading() ?? EMPTY_TEMP
}
