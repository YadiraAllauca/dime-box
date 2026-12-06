import { addMonths, addYears, format } from 'date-fns'
import { useCallback, useEffect, useState } from 'react'
import { db } from '@/db/db'
import { getSettings, setSetting } from '@/db/settings'
import { pendingBudgetAlerts, type BudgetAlert, type BudgetProgress } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { pendingTempBudgetAlerts, type TempBudgetAlert, type TempBudgetProgress } from '@/domain/tempBudgets'
import { showPhoneNotifications } from '@/ui/notify'
import { useBudgetProgressOrLoading, useTempBudgetProgressOrLoading } from './useBudgetProgress'

export interface AlertMessage {
  key: string
  level: BudgetAlert['level']
  title: string
  body: string
}

export function alertMessage(alert: BudgetAlert, categoryName: string, currency: string): AlertMessage {
  const p = alert.progress
  const limit = formatMoney(p.budget.limit, currency)
  const period = p.budget.period === 'monthly' ? 'monthly' : 'yearly'
  if (alert.level === 'over') {
    return {
      key: alert.key,
      level: 'over',
      title: `${categoryName} is over budget`,
      body: `${formatMoney(-p.remaining, currency)} over your ${limit} ${period} limit.`,
    }
  }
  return {
    key: alert.key,
    level: 'warning',
    title: `${categoryName} budget almost used`,
    body: `${formatMoney(p.remaining, currency)} left of ${limit} (${Math.round(p.ratio * 100)}% used).`,
  }
}

export function tempAlertMessage(alert: TempBudgetAlert, currency: string): AlertMessage {
  const p = alert.progress
  const name = p.budget.name
  const limit = formatMoney(p.budget.limit, currency)
  if (alert.level === 'over') {
    return { key: alert.key, level: 'over', title: `${name} is over budget`, body: `${formatMoney(-p.remaining, currency)} over its ${limit} limit.` }
  }
  return {
    key: alert.key,
    level: 'warning',
    title: `${name} budget almost used`,
    body: `${formatMoney(p.remaining, currency)} left of ${limit} (${Math.round(p.ratio * 100)}% used).`,
  }
}

/**
 * Keep only keys for the current and previous period so the list stays small.
 * Temporary budget keys (`temp:<id>:<level>`) stay while the budget exists.
 */
function prune(keys: Iterable<string>, tempIds: ReadonlySet<string>, now = new Date()): string[] {
  const live = new Set([
    format(now, 'yyyy-MM'),
    format(addMonths(now, -1), 'yyyy-MM'),
    format(now, 'yyyy'),
    format(addYears(now, -1), 'yyyy'),
  ])
  return [...new Set(keys)].filter((k) => {
    const [first, second = ''] = k.split(':')
    return first === 'temp' ? tempIds.has(second) : live.has(second)
  })
}

// Evaluations are serialized so two renders can never announce the same alert twice.
let queue: Promise<unknown> = Promise.resolve()

async function evaluate(progress: readonly BudgetProgress[], tempProgress: readonly TempBudgetProgress[]): Promise<AlertMessage[]> {
  const stored = await db.settings.get('budgetAlertsSent')
  const sent = new Set((stored?.value as string[] | undefined) ?? [])
  const now = Date.now()
  const { alerts, keys } = pendingBudgetAlerts(progress, sent, now)
  const temp = pendingTempBudgetAlerts(tempProgress, sent, now)
  const tempIds = new Set(tempProgress.map((p) => p.budget.id))
  if (keys.length === 0 && temp.keys.length === 0 && stored) return []
  await setSetting('budgetAlertsSent', prune([...sent, ...keys, ...temp.keys], tempIds, new Date(now)))
  // First run on this device: record existing crossings silently.
  if (!stored || alerts.length + temp.alerts.length === 0) return []

  const [settings, categories] = await Promise.all([getSettings(), db.categories.toArray()])
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const messages = [
    ...alerts.map((a) => alertMessage(a, names.get(a.progress.budget.categoryId) ?? 'A category', settings.baseCurrency)),
    ...temp.alerts.map((a) => tempAlertMessage(a, settings.baseCurrency)),
  ]
  if (settings.budgetNotifications) void showPhoneNotifications(messages).catch(() => undefined)
  return messages
}

/**
 * Watches budgets and transactions; whenever a change pushes a budget into
 * warning/over for the first time this period, returns it as an alert.
 */
export function useBudgetAlerts(): { alerts: AlertMessage[]; dismiss: (key: string) => void } {
  const progress = useBudgetProgressOrLoading()
  const tempProgress = useTempBudgetProgressOrLoading()
  const [alerts, setAlerts] = useState<AlertMessage[]>([])

  useEffect(() => {
    if (!progress || !tempProgress) return
    queue = queue.then(() => evaluate(progress, tempProgress)).then((fresh) => {
      if (fresh.length) setAlerts((cur) => [...cur, ...fresh])
    }, () => undefined)
  }, [progress, tempProgress])

  const dismiss = useCallback((key: string) => setAlerts((cur) => cur.filter((a) => a.key !== key)), [])
  return { alerts, dismiss }
}
