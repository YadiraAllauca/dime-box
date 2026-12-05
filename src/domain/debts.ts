import { addMonths, setDate, startOfDay } from 'date-fns'
import type { Debt, Minor, Transaction } from './types'

/**
 * Debts: money owed. Payments are expenses tagged with `debtId`. With an interest rate,
 * each payment first covers one month of interest on the balance before it; the rest
 * lowers what is owed. Close to how a fixed-installment loan works, enough to plan with.
 */

/** One month of interest on `balance` at a yearly rate in basis points. */
export function monthlyInterest(balance: Minor, rateBps: number | undefined): Minor {
  if (!rateBps || balance <= 0) return 0
  return Math.round((balance * rateBps) / 120_000)
}

export interface DebtStatus {
  /** Still owed, never below zero. */
  owed: Minor
  paid: Minor
  interestPaid: Minor
  principalPaid: Minor
  /** Paid beyond what was owed. */
  overpaid: Minor
  payments: number
}

export function debtStatus(debt: Pick<Debt, 'balance' | 'startDate' | 'rateBps'>, txs: readonly Pick<Transaction, 'amount' | 'date' | 'type'>[]): DebtStatus {
  const payments = txs.filter((t) => t.type === 'expense' && t.date >= debt.startDate).sort((a, b) => a.date - b.date)
  let balance = debt.balance
  let interestPaid = 0
  let paid = 0
  for (const p of payments) {
    const interest = Math.min(monthlyInterest(balance, debt.rateBps), p.amount)
    interestPaid += interest
    paid += p.amount
    balance -= p.amount - interest
  }
  return { owed: Math.max(0, balance), paid, interestPaid, principalPaid: paid - interestPaid, overpaid: Math.max(0, -balance), payments: payments.length }
}

/** The next due date (noon local) on or after `now`, from the payment day; else one month from now. */
export function nextPaymentDate(debt: Pick<Debt, 'paymentDay'>, now: number): number {
  const today = startOfDay(now)
  if (!debt.paymentDay) return addMonths(today, 1).setHours(12)
  const thisMonth = setDate(today, debt.paymentDay)
  return (thisMonth < today ? addMonths(thisMonth, 1) : thisMonth).setHours(12)
}

export type DebtProjection =
  | { kind: 'paid' }
  | { kind: 'no-payment' }
  | { kind: 'never'; monthlyInterest: Minor }
  | { kind: 'ends'; payments: number; interest: Minor; payoffDate: number; lastPayment: Minor }

const MAX_MONTHS = 600

/** Month-by-month projection from what is owed, at the usual payment. */
export function debtProjection(owed: Minor, debt: Pick<Debt, 'installment' | 'rateBps' | 'paymentDay'>, now: number): DebtProjection {
  if (owed <= 0) return { kind: 'paid' }
  const pay = debt.installment
  if (!pay) return { kind: 'no-payment' }
  let balance = owed
  let interest = 0
  let n = 0
  while (balance > 0) {
    const i = monthlyInterest(balance, debt.rateBps)
    if (pay <= i || n >= MAX_MONTHS) return { kind: 'never', monthlyInterest: monthlyInterest(owed, debt.rateBps) }
    interest += i
    balance += i - pay
    n++
  }
  return { kind: 'ends', payments: n, interest, payoffDate: addMonths(nextPaymentDate(debt, now), n - 1).getTime(), lastPayment: pay + balance }
}
