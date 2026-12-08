import type { Transaction } from './types'
import { debtProjection, debtStatus, linkEffect, monthlyInterest, nextPaymentDate, paymentCandidates } from './debts'

const day = (d: number, h = 12) => new Date(2026, 8, d, h).getTime()
const bank = { balance: 1_200_000, startDate: 0, rateBps: 1200, installment: 45_000, paymentDay: 5 }
const pay = (amount: number, date = 1) => ({ type: 'expense' as const, amount, date })

describe('debtStatus', () => {
  it('splits a payment into one month of interest and the rest', () => {
    expect(monthlyInterest(1_200_000, 1200)).toBe(12_000)
    expect(debtStatus(bank, [pay(45_000)])).toMatchObject({ owed: 1_167_000, paid: 45_000, interestPaid: 12_000, principalPaid: 33_000, payments: 1 })
  })

  it('without a rate every payment lowers what is owed, and ignores payments before the start', () => {
    const s = debtStatus({ balance: 100_000, startDate: day(10) }, [pay(30_000, day(5)), pay(30_000, day(20)), pay(80_000, day(30))])
    expect(s).toMatchObject({ owed: 0, paid: 110_000, overpaid: 10_000, interestPaid: 0, payments: 2 })
  })

  it('counts a payment made earlier in the day the money was borrowed', () => {
    const debt = { balance: 100_000, startDate: day(10) }
    expect(debtStatus(debt, [pay(30_000, day(10, 9))]).owed).toBe(70_000)
    expect(debtStatus(debt, [pay(30_000, day(9, 23))]).owed).toBe(100_000)
  })
})

describe('paymentCandidates', () => {
  const tx = (id: string, over: Partial<Transaction> = {}): Transaction => ({
    id, type: 'expense', amount: 5_000, accountId: 'a', date: day(1), source: 'manual', createdAt: 0, updatedAt: 0, ...over,
  })
  const ids = (txs: Transaction[], debt: { lender: string; installment?: number } = { lender: 'Banco Económico', installment: 10_000 }) =>
    paymentCandidates(debt, txs).map((t) => t.id)

  it('offers only expenses that belong to no debt or loan', () => {
    expect(ids([tx('ok'), tx('income', { type: 'income' }), tx('transfer', { type: 'transfer' }), tx('debt', { debtId: 'x' }), tx('loan', { loanId: 'x' })])).toEqual(['ok'])
  })

  it('puts likely payments first, then the newest', () => {
    const txs = [
      tx('old', { date: day(2) }),
      tx('new', { date: day(20) }),
      tx('amount', { amount: 10_900, date: day(3) }),
      tx('too far', { amount: 11_100, date: day(1) }),
      tx('both', { amount: 10_000, payee: 'BANCO ECONOMICO', date: day(1) }),
      tx('note', { note: 'cuota banco economico', date: day(4) }),
    ]
    expect(ids(txs)).toEqual(['both', 'note', 'amount', 'new', 'old', 'too far'])
  })

  it('matches a payee shorter than the lender, and works without a monthly payment', () => {
    expect(ids([tx('other', { date: day(9) }), tx('short', { payee: 'Económico' })], { lender: 'Banco Económico' })).toEqual(['short', 'other'])
  })
})

describe('linkEffect', () => {
  const debt = { balance: 100_000, startDate: day(10), rateBps: 1200 }

  it('keeps the borrowed date when every payment is on or after that day', () => {
    expect(linkEffect(debt, [], [pay(10_000, day(10, 9))])).toMatchObject({ startDate: day(10), moved: false, status: { owed: 91_000, interestPaid: 1_000 } })
  })

  it('moves the borrowed date to the day of the earliest payment, so it counts', () => {
    const e = linkEffect({ ...debt, rateBps: undefined }, [pay(10_000, day(12))], [pay(10_000, day(7, 9)), pay(10_000, day(5, 18))])
    expect(e).toMatchObject({ startDate: day(5), moved: true, status: { owed: 70_000, payments: 3 } })
  })

  it('changes nothing with no selection', () => {
    expect(linkEffect(debt, [], [])).toMatchObject({ startDate: day(10), moved: false, status: { owed: 100_000 } })
  })
})

describe('debtProjection', () => {
  const now = new Date(2026, 11, 4, 9).getTime()

  it('counts payments left and the payoff month', () => {
    const p = debtProjection(100_000, { installment: 30_000, paymentDay: 5 }, now)
    // First payment Dec 5, fourth (the payoff) Mar 5.
    expect(p).toMatchObject({ kind: 'ends', payments: 4, interest: 0, lastPayment: 10_000, payoffDate: new Date(2027, 2, 5, 12).getTime() })
  })

  it('adds interest month by month', () => {
    // n = −ln(1 − r·P/A) / ln(1 + r) = 31.2 → 32 payments, the last one smaller.
    expect(debtProjection(1_200_000, bank, now)).toMatchObject({
      kind: 'ends',
      payments: 32,
      lastPayment: expect.toSatisfy((v: number) => v > 0 && v < 45_000),
      interest: expect.toSatisfy((v: number) => v > 0),
    })
  })

  it('says when the payment does not cover the interest, or there is none', () => {
    expect(debtProjection(1_000_000, { installment: 15_000, rateBps: 2400 }, now)).toEqual({ kind: 'never', monthlyInterest: 20_000 })
    expect(debtProjection(1_000, {}, now).kind).toBe('no-payment')
    expect(debtProjection(0, bank, now).kind).toBe('paid')
  })
})

describe('nextPaymentDate', () => {
  it('uses this month while the day has not passed, else next month', () => {
    const d = (ts: number) => [new Date(ts).getMonth(), new Date(ts).getDate()]
    expect(d(nextPaymentDate({ paymentDay: 5 }, new Date(2026, 11, 4).getTime()))).toEqual([11, 5])
    expect(d(nextPaymentDate({ paymentDay: 5 }, new Date(2026, 11, 5, 18).getTime()))).toEqual([11, 5])
    expect(d(nextPaymentDate({ paymentDay: 5 }, new Date(2026, 11, 6).getTime()))).toEqual([0, 5])
  })
})
