import { debtProjection, debtStatus, monthlyInterest, nextPaymentDate } from './debts'

const bank = { balance: 1_200_000, startDate: 0, rateBps: 1200, installment: 45_000, paymentDay: 5 }
const pay = (amount: number, date = 1) => ({ type: 'expense' as const, amount, date })

describe('debtStatus', () => {
  it('splits a payment into one month of interest and the rest', () => {
    expect(monthlyInterest(1_200_000, 1200)).toBe(12_000)
    expect(debtStatus(bank, [pay(45_000)])).toMatchObject({ owed: 1_167_000, paid: 45_000, interestPaid: 12_000, principalPaid: 33_000, payments: 1 })
  })

  it('without a rate every payment lowers what is owed, and ignores payments before the start', () => {
    const s = debtStatus({ balance: 100_000, startDate: 10 }, [pay(30_000, 5), pay(30_000, 20), pay(80_000, 30)])
    expect(s).toMatchObject({ owed: 0, paid: 110_000, overpaid: 10_000, interestPaid: 0, payments: 2 })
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
