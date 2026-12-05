import { loanInterest, loansSummary, loanStatus, sortLoans, splitPayment } from './loans'
import type { Loan } from './types'

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12).getTime()
const loan = (p: Partial<Loan> = {}): Loan => ({ id: 'l', person: 'Juan', principal: 50_000, accountId: 'bank', lentDate: d(2026, 1, 1), createdAt: 0, ...p })
const lend = { type: 'transfer' as const, amount: 50_000, accountId: 'bank', date: d(2026, 1, 1), loanId: 'l' }
const back = (amount: number, date: number) => ({ type: 'transfer' as const, amount, accountId: 'lent', date, loanId: 'l' })
const interest = (amount: number, date: number) => ({ type: 'income' as const, amount, accountId: 'bank', date, loanId: 'l' })

describe('loanInterest', () => {
  it('is simple interest per month of 30 days or year of 365', () => {
    expect(loanInterest(100_000, 500, 'month', 90)).toBe(15_000)
    expect(loanInterest(100_000, 1_200, 'year', 365)).toBe(12_000)
    expect(loanInterest(100_000, 500, 'month', 0)).toBe(0)
  })

  it('rounds half up to the minor unit and stays exact on large amounts', () => {
    expect(loanInterest(1_000, 500, 'month', 1)).toBe(2) // 1.666…
    expect(loanInterest(100, 500, 'month', 3)).toBe(1) // 0.5
    expect(loanInterest(900_000_000_00, 10_000, 'year', 3_650)).toBe(9_000_000_000_00)
  })
})

describe('splitPayment', () => {
  it('returns the amount lent first, then interest', () => {
    expect(splitPayment(20_000, 50_000)).toEqual({ principal: 20_000, interest: 0 })
    expect(splitPayment(35_000, 30_000)).toEqual({ principal: 30_000, interest: 5_000 })
    expect(splitPayment(5_000, 0)).toEqual({ principal: 0, interest: 5_000 })
  })
})

describe('loanStatus', () => {
  it('tracks an expected total through partial payments', () => {
    const l = loan({ expectedTotal: 55_000, dueDate: d(2026, 3, 5) })
    const s = loanStatus(l, [lend, back(20_000, d(2026, 2, 1))], d(2026, 2, 10))
    expect(s).toMatchObject({ principalBack: 20_000, outstanding: 30_000, received: 20_000, expectedTotal: 55_000, remaining: 35_000, gain: 5_000, daysOut: 40, daysLeft: 23, state: 'active', canClose: false })
  })

  it('ignores other loans and is overdue past the return date', () => {
    const l = loan({ expectedTotal: 55_000, dueDate: d(2026, 3, 5) })
    const s = loanStatus(l, [lend, { ...back(50_000, d(2026, 2, 1)), loanId: 'other' }], d(2026, 3, 15))
    expect(s).toMatchObject({ outstanding: 50_000, daysLeft: -10, state: 'overdue' })
  })

  it('is repaid once the expected total arrives, and stops counting days', () => {
    const l = loan({ expectedTotal: 55_000 })
    const s = loanStatus(l, [lend, back(50_000, d(2026, 2, 1)), interest(5_000, d(2026, 2, 1))], d(2026, 6, 1))
    expect(s).toMatchObject({ outstanding: 0, interestReceived: 5_000, remaining: 0, state: 'repaid', daysOut: 31 })
  })

  it('lets the user accept less interest once the amount lent is back', () => {
    const txs = [lend, back(50_000, d(2026, 2, 1)), interest(2_000, d(2026, 2, 1))]
    expect(loanStatus(loan({ expectedTotal: 55_000 }), txs, d(2026, 3, 1))).toMatchObject({ state: 'active', canClose: true, remaining: 3_000 })
    expect(loanStatus(loan({ expectedTotal: 55_000, closedAt: d(2026, 3, 1) }), txs, d(2026, 4, 1))).toMatchObject({ state: 'repaid', expectedTotal: 52_000, gain: 2_000, remaining: 0 })
  })

  it('projects a rate to the return date', () => {
    const l = loan({ principal: 100_000, rateBps: 500, ratePer: 'month', dueDate: d(2026, 4, 1) })
    expect(loanStatus(l, [], d(2026, 1, 15))).toMatchObject({ expectedTotal: 115_000, gain: 15_000 })
  })

  it('accrues an open-ended rate to today, and freezes it once the amount lent is back', () => {
    const l = loan({ principal: 100_000, rateBps: 500, ratePer: 'month' })
    expect(loanStatus(l, [], d(2026, 3, 2))).toMatchObject({ expectedTotal: 110_000, state: 'active' })
    const paid = [back(100_000, d(2026, 3, 2)), interest(10_000, d(2026, 3, 2))]
    expect(loanStatus(l, paid, d(2026, 12, 1))).toMatchObject({ expectedTotal: 110_000, state: 'repaid' })
  })
})

describe('loansSummary and sortLoans', () => {
  const now = d(2026, 2, 10)
  const a = loanStatus(loan({ id: 'a', expectedTotal: 55_000, dueDate: d(2026, 3, 5) }), [{ ...back(20_000, d(2026, 2, 1)), loanId: 'a' }], now)
  const b = loanStatus(loan({ id: 'b', expectedTotal: 50_000, dueDate: d(2026, 2, 1) }), [], now)
  const done = loanStatus(loan({ id: 'c', expectedTotal: 50_000 }), [{ ...back(50_000, d(2026, 1, 20)), loanId: 'c' }], now)
  const open = loanStatus(loan({ id: 'e', expectedTotal: 50_000 }), [], now)

  it('adds up what is still out and expected, skipping repaid loans', () => {
    expect(loansSummary([a, b, done])).toEqual({ lentOut: 80_000, expectedBack: 85_000, expectedGain: 5_000, active: 2, overdue: 1 })
  })

  it('lists soonest return first, undated next, repaid last', () => {
    expect(sortLoans([done, open, a, b]).map((s) => s.loan.id)).toEqual(['b', 'a', 'e', 'c'])
  })
})
