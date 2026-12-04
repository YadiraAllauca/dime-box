import { dueOccurrences, nextOccurrence, occurrenceDate } from './recurring'

const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h).getTime()
const endOf = (y: number, m: number, day: number) => new Date(y, m - 1, day, 23, 59, 59, 999).getTime()

describe('occurrenceDate', () => {
  it('steps by day, week, month and year from the start', () => {
    expect(occurrenceDate(d(2026, 1, 30), 'daily', 3)).toBe(d(2026, 2, 2))
    expect(occurrenceDate(d(2026, 1, 5), 'weekly', 2)).toBe(d(2026, 1, 19))
    expect(occurrenceDate(d(2026, 1, 5), 'monthly', 3)).toBe(d(2026, 4, 5))
    expect(occurrenceDate(d(2026, 1, 5), 'yearly', 1)).toBe(d(2027, 1, 5))
  })

  it('falls back to the last day of a shorter month without drifting', () => {
    expect(occurrenceDate(d(2026, 1, 31), 'monthly', 1)).toBe(d(2026, 2, 28))
    expect(occurrenceDate(d(2026, 1, 31), 'monthly', 2)).toBe(d(2026, 3, 31))
  })
})

describe('dueOccurrences', () => {
  const monthly = { startDate: d(2026, 1, 5), frequency: 'monthly' as const, generated: 0 }

  it('creates the first occurrence once its date arrives', () => {
    expect(dueOccurrences(monthly, d(2026, 1, 5))).toEqual({ dates: [d(2026, 1, 5)], generated: 1 })
    expect(dueOccurrences(monthly, d(2026, 1, 4))).toEqual({ dates: [], generated: 0 })
  })

  it('catches up on missed occurrences, each on its own date', () => {
    expect(dueOccurrences({ ...monthly, generated: 1 }, d(2026, 3, 10))).toEqual({ dates: [d(2026, 2, 5), d(2026, 3, 5)], generated: 3 })
  })

  it('does not repeat what was already created', () => {
    expect(dueOccurrences({ ...monthly, generated: 3 }, d(2026, 3, 10)).dates).toEqual([])
  })

  it('stops at the end date, which is included', () => {
    const until = { ...monthly, endDate: endOf(2026, 6, 30) }
    expect(dueOccurrences(until, d(2026, 8, 1)).dates.at(-1)).toBe(d(2026, 6, 5))
    expect(dueOccurrences(until, d(2026, 8, 1)).generated).toBe(6)
    expect(dueOccurrences({ ...monthly, endDate: endOf(2026, 3, 5) }, d(2026, 8, 1)).dates).toHaveLength(3)
  })

  it('runs daily schedules and bounds a long catch-up', () => {
    const daily = { startDate: d(2026, 1, 1), frequency: 'daily' as const, generated: 0 }
    expect(dueOccurrences(daily, d(2026, 1, 10)).dates).toHaveLength(10)
    expect(dueOccurrences(daily, d(2036, 1, 1), 50)).toMatchObject({ generated: 50 })
  })
})

describe('nextOccurrence', () => {
  it('gives the next date, or nothing once ended', () => {
    const rule = { startDate: d(2026, 1, 5), frequency: 'monthly' as const, generated: 2, endDate: endOf(2026, 3, 31) }
    expect(nextOccurrence(rule)).toBe(d(2026, 3, 5))
    expect(nextOccurrence({ ...rule, generated: 3 })).toBeUndefined()
    expect(nextOccurrence({ ...rule, generated: 3, endDate: undefined })).toBe(d(2026, 4, 5))
  })
})
