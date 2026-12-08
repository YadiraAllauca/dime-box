import { addMonths, setDate, startOfDay } from 'date-fns'
import { fold } from './categorySearch'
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
  // By day: `startDate` is noon, and a payment made that morning counts too.
  const from = startOfDay(debt.startDate).getTime()
  const payments = txs.filter((t) => t.type === 'expense' && t.date >= from).sort((a, b) => a.date - b.date)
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

/** Expenses that could be payments of this debt: the likely ones first, then the newest. */
export function paymentCandidates<T extends Pick<Transaction, 'type' | 'amount' | 'date' | 'payee' | 'note' | 'debtId' | 'loanId'>>(
  debt: Pick<Debt, 'lender' | 'installment'>,
  txs: readonly T[],
): T[] {
  const lender = fold(debt.lender)
  const score = (t: T) => {
    const payee = fold(t.payee ?? '')
    const named = payee.includes(lender) || fold(t.note ?? '').includes(lender) || (payee.length >= 3 && lender.includes(payee))
    // Within 10% of the monthly payment.
    const close = debt.installment !== undefined && Math.abs(t.amount - debt.installment) * 10 <= debt.installment
    return (named ? 2 : 0) + (close ? 1 : 0)
  }
  return txs
    .filter((t) => t.type === 'expense' && !t.debtId && !t.loanId)
    .map((t) => ({ t, score: score(t) }))
    .sort((a, b) => b.score - a.score || b.t.date - a.t.date)
    .map(({ t }) => t)
}

type Payment = Pick<Transaction, 'amount' | 'date' | 'type'>

/** What linking `picked` does to a debt. Payments older than the borrowed date move it back, so they count. */
export function linkEffect(
  debt: Pick<Debt, 'balance' | 'startDate' | 'rateBps'>,
  payments: readonly Payment[],
  picked: readonly Payment[],
): { startDate: number; moved: boolean; status: DebtStatus } {
  const earliest = picked.reduce((min, t) => Math.min(min, t.date), Infinity)
  const moved = earliest < startOfDay(debt.startDate).getTime()
  const startDate = moved ? startOfDay(earliest).setHours(12) : debt.startDate
  return { startDate, moved, status: debtStatus({ ...debt, startDate }, [...payments, ...picked]) }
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
