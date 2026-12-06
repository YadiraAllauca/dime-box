import { addDays, differenceInCalendarDays, endOfDay, format, startOfDay } from 'date-fns'
import { effectOn } from './ledger'
import { formatMoney } from './money'
import type { Account, CardSettings, Minor, Transaction } from './types'

/**
 * Credit cards: billing cycles derived from the closing day. Nothing is stored per statement;
 * what closed, what is due and what was spent all come from the account and its transactions.
 */

export type CycleDays = Required<Pick<CardSettings, 'closingDay' | 'dueDay'>>

export interface Cycle {
  /** Start of the day after the previous closing. */
  start: number
  /** End of the closing day. */
  end: number
  /** Noon of the first due day after the closing. */
  dueDate: number
}

/** The card's closing and due day, when both are set. */
export function cycleDays(account: Pick<Account, 'kind' | 'card'>): CycleDays | undefined {
  const { closingDay, dueDay } = account.card ?? {}
  return account.kind === 'card' && closingDay && dueDay ? { closingDay, dueDay } : undefined
}

/** `day` of that month, or the month's last day when it is shorter. Months overflow into the next year. */
function clampedDay(year: number, month: number, day: number): Date {
  const last = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(day, last))
}

/** The cycle a moment falls in. */
export function cycleAt(days: CycleDays, date: number): Cycle {
  const d = startOfDay(date)
  let closing = clampedDay(d.getFullYear(), d.getMonth(), days.closingDay)
  if (d > closing) closing = clampedDay(d.getFullYear(), d.getMonth() + 1, days.closingDay)
  const y = closing.getFullYear()
  const m = closing.getMonth()
  const previous = clampedDay(y, m - 1, days.closingDay)
  let due = clampedDay(y, m, days.dueDay)
  if (due <= closing) due = clampedDay(y, m + 1, days.dueDay)
  return { start: addDays(previous, 1).getTime(), end: endOfDay(closing).getTime(), dueDate: due.setHours(12) }
}

export const previousCycle = (days: CycleDays, cycle: Cycle): Cycle => cycleAt(days, cycle.start - 1)
export const nextCycle = (days: CycleDays, cycle: Cycle): Cycle => cycleAt(days, cycle.end + 1)

/** What the card owes at a moment (all time when omitted), never below zero. */
export function owedAt(account: Pick<Account, 'id' | 'initialBalance'>, txs: readonly Transaction[], at = Infinity): Minor {
  const balance = txs.reduce((sum, t) => (t.date <= at ? sum + effectOn(account.id, t) : sum), account.initialBalance)
  return Math.max(0, -balance)
}

export interface CardStatus {
  /** Everything owed right now. */
  owed: Minor
  /** The cycle in progress. */
  current: Cycle
  /** The last cycle that closed; its statement is what is being paid. */
  last: Cycle
  /** What was owed when `last` closed. */
  statement: Minor
  /** Statement minus what was paid into the card since; purchases after the closing don't count. */
  due: Minor
  /** Calendar days until `last.dueDate`; negative when overdue. */
  daysLeft: number
}

/** Where a card stands today. `undefined` without a closing and due day. */
export function cardStatus(account: Account, txs: readonly Transaction[], now: number): CardStatus | undefined {
  const days = cycleDays(account)
  if (!days) return undefined
  const current = cycleAt(days, now)
  const last = previousCycle(days, current)
  const statement = owedAt(account, txs, last.end)
  let credits = 0
  for (const t of txs) {
    if (t.date <= last.end) continue
    const effect = effectOn(account.id, t)
    if (effect > 0) credits += effect
  }
  return {
    owed: owedAt(account, txs),
    current,
    last,
    statement,
    due: Math.max(0, statement - credits),
    daysLeft: differenceInCalendarDays(last.dueDate, now),
  }
}

/** Credit left under the limit; `undefined` without a limit. */
export function availableCredit(account: Pick<Account, 'card'>, owed: Minor): Minor | undefined {
  const limit = account.card?.creditLimit
  return limit ? limit - owed : undefined
}

export interface CycleSpending {
  total: Minor
  /** Largest first. Expenses without a category are under `''`. */
  byCategory: Array<[categoryId: string, amount: Minor]>
}

/** Purchases on the card dated inside the cycle. */
export function cycleSpending(accountId: string, cycle: Cycle, txs: readonly Transaction[]): CycleSpending {
  const map = new Map<string, Minor>()
  let total = 0
  for (const t of txs) {
    if (t.type !== 'expense' || t.accountId !== accountId || t.date < cycle.start || t.date > cycle.end) continue
    total += t.amount
    const key = t.categoryId ?? ''
    map.set(key, (map.get(key) ?? 0) + t.amount)
  }
  return { total, byCategory: [...map].sort((a, b) => b[1] - a[1]) }
}

export interface CardDue {
  account: Account
  due: Minor
  dueDate: number
  daysLeft: number
}

/** Cards with something still due whose due date is at most `within` days away, or already past. */
export function cardsDueSoon(accounts: readonly Account[], txs: readonly Transaction[], now: number, within = 3): CardDue[] {
  const rows: CardDue[] = []
  for (const account of accounts) {
    if (account.archived) continue
    const s = cardStatus(account, txs, now)
    if (s && s.due > 0 && s.daysLeft <= within) rows.push({ account, due: s.due, dueDate: s.last.dueDate, daysLeft: s.daysLeft })
  }
  return rows.sort((a, b) => a.dueDate - b.dueDate)
}

/** "due today", "due in 3 days", "overdue by 2 days". */
export function dueText(daysLeft: number): string {
  if (daysLeft === 0) return 'due today'
  if (daysLeft === 1) return 'due tomorrow'
  if (daysLeft > 1) return `due in ${daysLeft} days`
  return daysLeft === -1 ? 'overdue by 1 day' : `overdue by ${-daysLeft} days`
}

export interface CardReminder {
  /** `card:<account id>:<closing day, yyyy-MM-dd>:<kind>`; stable while the plan doesn't change. */
  key: string
  accountId: string
  kind: 'closed' | 'soon' | 'due'
  /** 09:00 local on the day it should show. */
  at: number
  title: string
  body: string
}

const at9 = (day: number | Date) => startOfDay(day).setHours(9)

/**
 * Every reminder each card should give: when its statement closes, 3 days before the due date
 * and on the due date. The cycle in progress is planned with what is owed right now, so the plan
 * stays right while the app is closed. Past entries are included; the caller keeps the future ones.
 */
export function cardReminders(accounts: readonly Account[], txs: readonly Transaction[], now: number, currency: string): CardReminder[] {
  const out: CardReminder[] = []
  for (const account of accounts) {
    if (account.archived) continue
    const s = cardStatus(account, txs, now)
    if (!s) continue
    for (const [cycle, amount] of [[s.last, s.due], [s.current, s.owed]] as const) {
      if (amount <= 0) continue
      const money = formatMoney(amount, account.currency || currency)
      const base = `card:${account.id}:${format(cycle.end, 'yyyy-MM-dd')}`
      const day = format(cycle.dueDate, 'MMM d')
      const entry = (kind: CardReminder['kind'], at: number, title: string, body: string) => out.push({ key: `${base}:${kind}`, accountId: account.id, kind, at, title, body })
      entry('closed', at9(addDays(cycle.end, 1)), `${account.name} closed`, `${money} due on ${day}`)
      entry('soon', at9(addDays(cycle.dueDate, -3)), `${account.name} is due in 3 days`, `Pay ${money} by ${day}`)
      entry('due', at9(cycle.dueDate), `${account.name} is due today`, `Pay ${money}`)
    }
  }
  return out.sort((a, b) => a.at - b.at)
}
