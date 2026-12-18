import { clampMonth, monthKey, monthRange, parseMonthKey, stepMonth, swipeStep } from './monthNav'

const at = (y: number, m: number, d = 1) => new Date(y, m - 1, d, 12).getTime()
const start = (y: number, m: number) => new Date(y, m - 1, 1).getTime()

describe('month keys', () => {
  it('round-trips a month', () => {
    expect(monthKey(at(2026, 3, 17))).toBe('2026-03')
    expect(parseMonthKey('2026-03')).toBe(start(2026, 3))
  })

  it('rejects anything that is not a month', () => {
    for (const bad of [null, '', '2026', '2026-13', '2026-00', '2026-3', 'abc']) expect(parseMonthKey(bad)).toBeUndefined()
  })
})

describe('month range', () => {
  const range = monthRange(at(2026, 1, 20), at(2026, 12, 18))

  it('goes from the oldest transaction to this month', () => {
    expect(range).toEqual({ first: start(2026, 1), last: start(2026, 12) })
  })

  it('is just this month without transactions, or when they are all in the future', () => {
    expect(monthRange(undefined, at(2026, 12, 18))).toEqual({ first: start(2026, 12), last: start(2026, 12) })
    expect(monthRange(at(2027, 2), at(2026, 12, 18)).first).toBe(start(2026, 12))
  })

  it('steps one month and stops at both ends', () => {
    expect(stepMonth(start(2026, 12), -1, range)).toBe(start(2026, 11))
    expect(stepMonth(start(2026, 12), 1, range)).toBe(start(2026, 12))
    expect(stepMonth(start(2026, 1), -1, range)).toBe(start(2026, 1))
    expect(stepMonth(start(2025, 12), 1, { first: start(2025, 1), last: start(2026, 12) })).toBe(start(2026, 1))
  })

  it('brings a month from outside back in', () => {
    expect(clampMonth(at(2030, 5), range)).toBe(start(2026, 12))
    expect(clampMonth(at(2020, 5), range)).toBe(start(2026, 1))
  })
})

describe('swipeStep', () => {
  it('goes to the next month on a swipe to the left and back on one to the right', () => {
    expect(swipeStep({ dx: -90, dy: 8, ms: 200 })).toBe(1)
    expect(swipeStep({ dx: 90, dy: -8, ms: 200 })).toBe(-1)
  })

  it('ignores taps, scrolls, diagonals and slow drags', () => {
    expect(swipeStep({ dx: -12, dy: 0, ms: 80 })).toBe(0)
    expect(swipeStep({ dx: -70, dy: 300, ms: 200 })).toBe(0)
    expect(swipeStep({ dx: -80, dy: 60, ms: 200 })).toBe(0)
    expect(swipeStep({ dx: -200, dy: 0, ms: 1500 })).toBe(0)
  })
})
