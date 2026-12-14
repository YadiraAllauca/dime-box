import { categoryHistory, goalForecast, monthlyPicture } from './insights'

const at = (m: number, d = 10) => new Date(2026, m, d, 12).getTime()
const now = new Date(2026, 11, 4).getTime() // December: Sep, Oct, Nov are the full months
const e = (amount: number, date: number, categoryId = 'food', debtId?: string) => ({ type: 'expense' as const, amount, date, categoryId, ...(debtId ? { debtId } : {}) })
const i = (amount: number, date: number) => ({ type: 'income' as const, amount, date, categoryId: 'salary' })

describe('monthlyPicture', () => {
  it('averages the last three full months, ignoring transfers and the current month', () => {
    const txs = [
      i(200_000, at(8)), i(200_000, at(9)), i(200_000, at(10)),
      e(100_000, at(8)), e(120_000, at(9)), e(140_000, at(10)),
      e(45_000, at(10), 'debt', 'bank'),
      { type: 'transfer' as const, amount: 999_999, date: at(9) },
      e(500_000, at(11)), // December: not a full month yet
      e(500_000, at(7)), // August: outside the window
    ]
    const p = monthlyPicture(txs, now)
    expect(p).toMatchObject({ months: 3, income: 200_000, spending: 135_000, left: 65_000, debtPayments: 15_000 })
    expect(p.byCategory).toEqual([{ categoryId: 'food', average: 120_000 }, { categoryId: 'debt', average: 15_000 }])
  })

  it('does not average against months before the first movement', () => {
    const p = monthlyPicture([i(300_000, at(10, 1)), e(100_000, at(10, 2))], now)
    expect(p).toMatchObject({ months: 1, income: 300_000, spending: 100_000, left: 200_000 })
    expect(monthlyPicture([e(100, at(11))], now).months).toBe(0)
  })
})

describe('categoryHistory', () => {
  it('gives each month, the purchases and the scheduled part of the averaged months', () => {
    const txs = [
      i(200_000, at(8)),
      e(3_000, at(8, 3), 'fuel'), e(4_000, at(8, 20), 'fuel'),
      e(5_000, at(9), 'fuel'),
      e(3_500, at(10, 2), 'fuel'), e(4_500, at(10, 28), 'fuel'),
      { ...e(60_000, at(8, 1), 'rent'), recurringId: 'r' }, { ...e(60_000, at(9, 1), 'rent'), recurringId: 'r' }, { ...e(60_000, at(10, 1), 'rent'), recurringId: 'r' },
      e(9_999, at(11), 'fuel'), // current month: left out
      { type: 'transfer' as const, amount: 1, date: at(9) },
    ]
    const h = categoryHistory(txs, monthlyPicture(txs, now))
    expect(h.get('fuel')).toEqual({ monthly: [7_000, 5_000, 8_000], purchases: 5, typical: 4_000, biggest: 5_000, scheduled: 0 })
    expect(h.get('rent')).toMatchObject({ monthly: [60_000, 60_000, 60_000], purchases: 3, scheduled: 60_000 })
    expect(h.has('salary')).toBe(false)
  })

  it('is empty without a full month', () => {
    const txs = [e(100, at(11))]
    expect(categoryHistory(txs, monthlyPicture(txs, now)).size).toBe(0)
  })
})

describe('goalForecast', () => {
  it('is on track when what is left covers what is needed', () => {
    const f = goalForecast({ target: 300_000, targetDate: new Date(2027, 6, 31).getTime() }, 90_000, 40_000, now)
    // 2,100 missing, 7 months until July: 300 a month; at 400 a month it takes 6.
    expect(f).toMatchObject({ saved: 90_000, remaining: 210_000, neededPerMonth: 30_000, onTrack: true, monthsToGo: 6, reached: false })
    expect(f.progress).toBeCloseTo(0.3)
  })

  it('has no date when nothing is left, and caps saved at the target', () => {
    const f = goalForecast({ target: 100_000 }, 20_000, 0, now)
    expect(f.monthsToGo).toBeUndefined()
    expect(f.eta).toBeUndefined()
    expect(goalForecast({ target: 100_000 }, 150_000, 0, now)).toMatchObject({ saved: 100_000, reached: true, progress: 1 })
    expect(goalForecast({ target: 100_000 }, -5_000, 10_000, now).saved).toBe(0)
  })
})
