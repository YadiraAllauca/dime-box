import {
  addMonths,
  eachMonthOfInterval,
  endOfMonth,
  endOfYear,
  format,
  startOfMonth,
  startOfYear,
} from 'date-fns'
import { canBeNegative } from './accounts'
import type { Account, Budget, Minor, Transaction, TransactionType } from './types'

export interface Period {
  start: number
  end: number
}

export function monthPeriod(date: Date | number): Period {
  return { start: startOfMonth(date).getTime(), end: endOfMonth(date).getTime() }
}

export function yearPeriod(date: Date | number): Period {
  return { start: startOfYear(date).getTime(), end: endOfYear(date).getTime() }
}

export function inPeriod(t: Pick<Transaction, 'date'>, p: Period): boolean {
  return t.date >= p.start && t.date <= p.end
}

/** The part of a transaction that moves a balance. */
export type Movement = Pick<Transaction, 'type' | 'amount' | 'accountId' | 'toAccountId'>

/** Signed effect of a transaction on one account. */
export function effectOn(accountId: string, t: Movement): Minor {
  if (t.type === 'income') return t.accountId === accountId ? t.amount : 0
  if (t.type === 'expense') return t.accountId === accountId ? -t.amount : 0
  // transfer
  let delta = 0
  if (t.accountId === accountId) delta -= t.amount
  if (t.toAccountId === accountId) delta += t.amount
  return delta
}

export function accountBalance(account: Account, txs: readonly Transaction[]): Minor {
  return txs.reduce((sum, t) => sum + effectOn(account.id, t), account.initialBalance)
}

/**
 * Balance of `account` once `draft` is saved. `replacingId` is the stored transaction the draft
 * replaces (an edit), so it is not counted twice.
 */
export function balanceAfter(account: Account, txs: readonly Transaction[], draft: Movement, replacingId?: string): Minor {
  const kept = replacingId ? txs.filter((t) => t.id !== replacingId) : txs
  return accountBalance(account, kept) + effectOn(account.id, draft)
}

/**
 * The balance `draft` would leave on the account its money leaves, when that is below zero and the
 * account can't be negative (cash, bank, savings, wallet). Undefined when there is nothing to warn about.
 */
export function overdrawAfter(accounts: readonly Account[], txs: readonly Transaction[], draft: Movement, replacingId?: string): { account: Account; balance: Minor } | undefined {
  if (draft.type === 'income' || draft.amount <= 0) return undefined
  const account = accounts.find((a) => a.id === draft.accountId)
  if (!account || canBeNegative(account.kind)) return undefined
  const balance = balanceAfter(account, txs, draft, replacingId)
  return balance < 0 ? { account, balance } : undefined
}

export function balances(accounts: readonly Account[], txs: readonly Transaction[]): Map<string, Minor> {
  const map = new Map<string, Minor>(accounts.map((a) => [a.id, a.initialBalance]))
  for (const t of txs) {
    for (const id of [t.accountId, t.toAccountId]) {
      if (id && map.has(id)) map.set(id, map.get(id)! + effectOn(id, t))
    }
  }
  return map
}

/**
 * Total of the given accounts' balances at each moment in `ends` (epoch ms, ascending): what the
 * user had once every transaction up to that moment is counted. Starting balances count from the
 * beginning.
 */
export function balanceHistory(accounts: readonly Pick<Account, 'id' | 'initialBalance'>[], txs: readonly Transaction[], ends: readonly number[]): Minor[] {
  const ids = new Set(accounts.map((a) => a.id))
  const sorted = [...txs].sort((a, b) => a.date - b.date)
  let sum = accounts.reduce((s, a) => s + a.initialBalance, 0)
  let i = 0
  return ends.map((end) => {
    for (; i < sorted.length && sorted[i]!.date <= end; i++) {
      const t = sorted[i]!
      for (const id of [t.accountId, t.toAccountId]) {
        if (id && ids.has(id)) sum += effectOn(id, t)
      }
    }
    return sum
  })
}

/**
 * Transactions of one type (or all) whose payee, note or category name contains the query.
 * `categoryName` resolves a category id to its name.
 */
export function filterTransactions<T extends Pick<Transaction, 'type' | 'payee' | 'note' | 'categoryId'>>(
  txs: readonly T[],
  filter: { type?: TransactionType | 'all'; query?: string },
  categoryName: (id: string) => string | undefined = () => undefined,
): T[] {
  const q = (filter.query ?? '').trim().toLowerCase()
  const type = filter.type ?? 'all'
  return txs.filter((t) => {
    if (type !== 'all' && t.type !== type) return false
    if (!q) return true
    return [t.payee, t.note, t.categoryId && categoryName(t.categoryId)].join(' ').toLowerCase().includes(q)
  })
}

export interface BalanceSplit {
  /** Spendable money: every account except savings and lent money (cards included, so debt lowers it). */
  available: Minor
  /** Money set aside in savings accounts. */
  savings: Minor
  /** Money lent to others that hasn't come back yet. */
  lent: Minor
  total: Minor
  hasSavings: boolean
}

/** Splits account balances into available, savings and lent money, by account kind. */
export function splitBalances(accounts: readonly Pick<Account, 'id' | 'kind'>[], byAccount: ReadonlyMap<string, Minor>): BalanceSplit {
  let available = 0
  let savings = 0
  let lent = 0
  let hasSavings = false
  for (const a of accounts) {
    const v = byAccount.get(a.id) ?? 0
    if (a.kind === 'savings') {
      savings += v
      hasSavings = true
    } else if (a.kind === 'loan') lent += v
    else available += v
  }
  return { available, savings, lent, total: available + savings + lent, hasSavings }
}

export interface Totals {
  income: Minor
  expense: Minor
  net: Minor
}

/** Income/expense totals. Transfers move money between own accounts and are excluded. */
export function totals(txs: readonly Transaction[], p?: Period): Totals {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (p && !inPeriod(t, p)) continue
    if (t.type === 'income') income += t.amount
    else if (t.type === 'expense') expense += t.amount
  }
  return { income, expense, net: income - expense }
}

export interface IncomeUse {
  /** Expenses as a whole percentage of income; above 100 when more was spent than earned. */
  spent: number
  /** What is left of the income, as a percentage; never below zero. */
  kept: number
}

/** How much of the income the expenses took. `undefined` without income. */
export function incomeUse(t: Pick<Totals, 'income' | 'expense'>): IncomeUse | undefined {
  if (t.income <= 0) return undefined
  const spent = Math.round((t.expense * 100) / t.income)
  return { spent, kept: Math.max(0, 100 - spent) }
}

export interface MonthShares {
  /** 1 when there is income, 0 without. */
  income: number
  /** Part of the income that was spent, capped at 1. */
  spent: number
  /** Part of the income that is left; when `over`, how far past the income the spending went, capped at 1. */
  left: number
  /** More was spent than earned. */
  over: boolean
}

/** A period as shares of its income, each 0..1, for gauges that all use the income as their full mark. */
export function monthShares(t: Pick<Totals, 'income' | 'expense'>): MonthShares {
  if (t.income <= 0) {
    const spent = t.expense > 0 ? 1 : 0
    return { income: 0, spent, left: spent, over: t.expense > 0 }
  }
  const over = t.expense > t.income
  return {
    income: 1,
    spent: Math.min(1, t.expense / t.income),
    left: Math.min(1, Math.abs(t.income - t.expense) / t.income),
    over,
  }
}

export function spentByCategory(txs: readonly Transaction[], p: Period, type: 'income' | 'expense' = 'expense'): Map<string, Minor> {
  const map = new Map<string, Minor>()
  for (const t of txs) {
    if (t.type !== type || !inPeriod(t, p) || !t.categoryId) continue
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount)
  }
  return map
}

export interface BudgetProgress {
  budget: Budget
  spent: Minor
  remaining: Minor
  /** 0..n, 1 means exactly on the limit. */
  ratio: number
  status: 'ok' | 'warning' | 'over'
}

export function budgetProgress(budget: Budget, txs: readonly Transaction[], now: Date | number = Date.now()): BudgetProgress {
  const p = budget.period === 'monthly' ? monthPeriod(now) : yearPeriod(now)
  const spent = spentByCategory(txs, p).get(budget.categoryId) ?? 0
  const ratio = budget.limit > 0 ? spent / budget.limit : 0
  return {
    budget,
    spent,
    remaining: budget.limit - spent,
    ratio,
    status: budgetStatus(ratio),
  }
}

/** `ok` below 80% of the limit, `warning` from 80% to 100%, `over` above 100%. */
export function budgetStatus(ratio: number): BudgetProgress['status'] {
  return ratio > 1 ? 'over' : ratio >= 0.8 ? 'warning' : 'ok'
}

export interface MonthBucket extends Totals {
  key: string
  label: string
  start: number
}

/** Monthly income/expense series for the year containing `date`. */
export function monthlySeries(txs: readonly Transaction[], year: Date | number): MonthBucket[] {
  const y = yearPeriod(year)
  const buckets = eachMonthOfInterval({ start: y.start, end: y.end }).map<MonthBucket>((m) => ({
    key: format(m, 'yyyy-MM'),
    label: format(m, 'MMM'),
    start: m.getTime(),
    income: 0,
    expense: 0,
    net: 0,
  }))
  for (const t of txs) {
    if (!inPeriod(t, y) || t.type === 'transfer') continue
    const b = buckets[new Date(t.date).getMonth()]!
    if (t.type === 'income') b.income += t.amount
    else b.expense += t.amount
  }
  for (const b of buckets) b.net = b.income - b.expense
  return buckets
}

export function budgetPeriodKey(period: Budget['period'], now: Date | number): string {
  return format(now, period === 'monthly' ? 'yyyy-MM' : 'yyyy')
}

export interface BudgetAlert {
  key: string
  level: 'warning' | 'over'
  progress: BudgetProgress
}

/**
 * Alerts for budgets that reached `warning` or `over` in the current period
 * and haven't been announced yet. A budget that jumps straight to `over`
 * yields only the `over` alert (and marks `warning` as sent too).
 */
export function pendingBudgetAlerts(
  progress: readonly BudgetProgress[],
  sent: ReadonlySet<string>,
  now: Date | number = Date.now(),
): { alerts: BudgetAlert[]; keys: string[] } {
  const alerts: BudgetAlert[] = []
  const keys: string[] = []
  for (const p of progress) {
    if (p.status === 'ok') continue
    const base = `${p.budget.id}:${budgetPeriodKey(p.budget.period, now)}`
    const levelKey = `${base}:${p.status}`
    if (sent.has(levelKey)) continue
    keys.push(levelKey)
    if (p.status === 'over' && !sent.has(`${base}:warning`)) keys.push(`${base}:warning`)
    alerts.push({ key: levelKey, level: p.status, progress: p })
  }
  return { alerts, keys }
}

/**
 * What one category took in each of the last `months` months, oldest first, ending with the
 * month of `now`. Used to pick a budget limit against what was really spent.
 */
export function categoryHistory(txs: readonly Transaction[], categoryId: string, months: number, now: Date | number): Array<{ key: string; label: string; spent: Minor }> {
  const first = startOfMonth(addMonths(now, 1 - months))
  const buckets = eachMonthOfInterval({ start: first, end: now }).map((m) => ({ key: format(m, 'yyyy-MM'), label: format(m, 'MMM'), spent: 0 }))
  const byKey = new Map(buckets.map((b) => [b.key, b]))
  for (const t of txs) {
    if (t.type !== 'expense' || t.categoryId !== categoryId) continue
    const b = byKey.get(format(t.date, 'yyyy-MM'))
    if (b) b.spent += t.amount
  }
  return buckets
}
