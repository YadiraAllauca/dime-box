import { differenceInCalendarDays } from 'date-fns'
import type { Loan, Minor, Transaction } from './types'

/** Whole days from one date to another, never negative. */
export function daysBetween(from: number, to: number): number {
  return Math.max(0, differenceInCalendarDays(to, from))
}

/**
 * Simple interest on `principal` at `bps` basis points (100 bps = 1%) per month (30 days)
 * or per year (365 days), for `days` days. Integer math, rounded half up.
 */
export function loanInterest(principal: Minor, bps: number, per: 'month' | 'year', days: number): Minor {
  const den = 10_000n * (per === 'month' ? 30n : 365n)
  const num = BigInt(principal) * BigInt(bps) * BigInt(Math.max(0, days))
  return Number((num * 2n + den) / (den * 2n))
}

/** A repayment returns the amount lent first; whatever is beyond it is interest. */
export function splitPayment(amount: Minor, outstandingPrincipal: Minor): { principal: Minor; interest: Minor } {
  const principal = Math.min(amount, Math.max(0, outstandingPrincipal))
  return { principal, interest: amount - principal }
}

export interface LoanStatus {
  loan: Loan
  /** Amount lent that has come back. */
  principalBack: Minor
  /** Amount lent still out. */
  outstanding: Minor
  interestReceived: Minor
  /** Everything received: amount lent returned plus interest. */
  received: Minor
  /** Total expected back over the life of the loan (what was received, once repaid by hand). */
  expectedTotal: Minor
  /** Still expected: `expectedTotal - received`, never negative. */
  remaining: Minor
  /** Projected gain: `expectedTotal - principal`. */
  gain: Minor
  /** Days the money has been out (until it was repaid, or until now). */
  daysOut: number
  /** Days until the expected return date; negative when overdue. Absent with no date. */
  daysLeft?: number
  state: 'active' | 'overdue' | 'repaid'
  /** The amount lent is back but less than expected was received: the user may accept it as repaid. */
  canClose: boolean
}

type LoanTx = Pick<Transaction, 'type' | 'amount' | 'accountId' | 'date' | 'loanId'>

/**
 * State of a loan from its terms and its transactions. A loan's transactions are:
 * the lending transfer (out of the source account), repayment transfers (back from the
 * internal "Lent" account) and interest incomes.
 */
export function loanStatus(loan: Loan, txs: readonly LoanTx[], now: number): LoanStatus {
  let principalBack = 0
  let interestReceived = 0
  let lastPayment: number | undefined
  for (const t of txs) {
    if (t.loanId !== loan.id) continue
    const repayment = t.type === 'transfer' && t.accountId !== loan.accountId
    if (repayment) principalBack += t.amount
    else if (t.type === 'income') interestReceived += t.amount
    else continue
    lastPayment = Math.max(lastPayment ?? 0, t.date)
  }
  const outstanding = Math.max(0, loan.principal - principalBack)
  const received = principalBack + interestReceived
  const closed = loan.closedAt !== undefined

  let expectedTotal: Minor
  if (closed) expectedTotal = received
  else if (loan.expectedTotal !== undefined) expectedTotal = loan.expectedTotal
  else if (loan.rateBps !== undefined) {
    // Interest runs to the return date; with none, to today, or to the last payment once the amount lent is back.
    const until = loan.dueDate ?? (outstanding === 0 && lastPayment !== undefined ? lastPayment : now)
    expectedTotal = loan.principal + loanInterest(loan.principal, loan.rateBps, loan.ratePer ?? 'month', daysBetween(loan.lentDate, until))
  } else expectedTotal = loan.principal

  const repaid = closed || received >= expectedTotal
  const daysLeft = loan.dueDate !== undefined ? differenceInCalendarDays(loan.dueDate, now) : undefined
  return {
    loan,
    principalBack,
    outstanding,
    interestReceived,
    received,
    expectedTotal,
    remaining: Math.max(0, expectedTotal - received),
    gain: expectedTotal - loan.principal,
    daysOut: daysBetween(loan.lentDate, repaid ? (lastPayment ?? loan.closedAt ?? now) : now),
    ...(daysLeft !== undefined ? { daysLeft } : {}),
    state: repaid ? 'repaid' : daysLeft !== undefined && daysLeft < 0 ? 'overdue' : 'active',
    canClose: !repaid && outstanding === 0,
  }
}

export interface LoansSummary {
  /** Amount lent that is still out, over loans not yet repaid. */
  lentOut: Minor
  /** What is still expected back from them, interest included. */
  expectedBack: Minor
  /** Their projected gain. */
  expectedGain: Minor
  active: number
  overdue: number
}

export function loansSummary(statuses: readonly LoanStatus[]): LoansSummary {
  const out: LoansSummary = { lentOut: 0, expectedBack: 0, expectedGain: 0, active: 0, overdue: 0 }
  for (const s of statuses) {
    if (s.state === 'repaid') continue
    out.lentOut += s.outstanding
    out.expectedBack += s.remaining
    out.expectedGain += s.gain
    out.active++
    if (s.state === 'overdue') out.overdue++
  }
  return out
}

/** Active loans first, soonest expected return on top (undated last); repaid ones at the end, newest first. */
export function sortLoans(statuses: readonly LoanStatus[]): LoanStatus[] {
  const rank = (s: LoanStatus) => (s.state === 'repaid' ? 1 : 0)
  return [...statuses].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b)
    if (rank(a) === 1) return b.loan.lentDate - a.loan.lentDate
    return (a.loan.dueDate ?? Infinity) - (b.loan.dueDate ?? Infinity) || a.loan.lentDate - b.loan.lentDate
  })
}
