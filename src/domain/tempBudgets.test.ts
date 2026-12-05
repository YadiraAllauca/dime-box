import { canAssign, linkProblem, pendingTempBudgetAlerts, splitTempBudgets, tempBudgetProgress } from './tempBudgets'
import type { TempBudget } from './types'

const day = (d: number, h = 12) => new Date(2026, 0, d, h).getTime()
const trip: TempBudget = { id: 'trip', name: 'Trip', limit: 30_000, startDate: new Date(2026, 0, 10).getTime(), endDate: new Date(2026, 0, 15, 23, 59, 59, 999).getTime(), createdAt: 0 }
const party: TempBudget = { ...trip, id: 'party', name: 'Party', startDate: new Date(2026, 1, 1).getTime(), endDate: new Date(2026, 1, 2, 23, 59, 59, 999).getTime() }
const old: TempBudget = { ...trip, id: 'old', name: 'Old', startDate: new Date(2025, 11, 1).getTime(), endDate: new Date(2025, 11, 3, 23, 59, 59, 999).getTime() }

describe('canAssign', () => {
  it('offers only budgets that have not finished and whose range holds the date', () => {
    const now = day(12)
    expect([trip, party, old].filter((b) => canAssign(b, day(12), now)).map((b) => b.id)).toEqual(['trip'])
    expect(canAssign(trip, day(15, 23), now)).toBe(true)
    expect(canAssign(trip, day(16, 0), now)).toBe(false)
    expect(canAssign(trip, day(12), day(16))).toBe(false)
  })
})

describe('linkProblem', () => {
  it('accepts no link and valid links', () => {
    expect(linkProblem({ date: day(12) }, undefined, undefined, day(12))).toBeUndefined()
    expect(linkProblem({ date: day(12), tempBudgetId: 'trip' }, trip, undefined, day(12))).toBeUndefined()
  })

  it('refuses a date outside the range of a running budget', () => {
    expect(linkProblem({ date: day(20), tempBudgetId: 'trip' }, trip, 'trip', day(12))).toMatch(/outside the Trip budget/)
  })

  it('keeps an existing link to a finished budget but refuses a new one', () => {
    expect(linkProblem({ date: day(12), tempBudgetId: 'trip' }, trip, 'trip', day(20))).toBeUndefined()
    expect(linkProblem({ date: day(12), tempBudgetId: 'trip' }, trip, undefined, day(20))).toMatch(/has finished/)
    expect(linkProblem({ date: day(12), tempBudgetId: 'gone' }, undefined, undefined, day(12))).toMatch(/no longer exists/)
  })
})

describe('tempBudgetProgress', () => {
  it('sums only the expenses linked to it', () => {
    const p = tempBudgetProgress(trip, [
      { type: 'expense', amount: 10_000, tempBudgetId: 'trip' },
      { type: 'expense', amount: 8_000, tempBudgetId: 'trip' },
      { type: 'expense', amount: 5_000 },
      { type: 'expense', amount: 1_000, tempBudgetId: 'party' },
    ])
    expect([p.spent, p.remaining, p.status]).toEqual([18_000, 12_000, 'ok'])
    expect(tempBudgetProgress(trip, [{ type: 'expense', amount: 32_000, tempBudgetId: 'trip' }]).status).toBe('over')
  })
})

describe('splitTempBudgets', () => {
  it('lists running and upcoming by start, finished by latest end', () => {
    const later: TempBudget = { ...old, id: 'later', endDate: old.endDate + 1 }
    const { current, finished } = splitTempBudgets([party, old, trip, later], day(12), (b) => b)
    expect(current.map((b) => b.id)).toEqual(['trip', 'party'])
    expect(finished.map((b) => b.id)).toEqual(['later', 'old'])
  })
})

describe('pendingTempBudgetAlerts', () => {
  const over = tempBudgetProgress(trip, [{ type: 'expense', amount: 32_000, tempBudgetId: 'trip' }])

  it('alerts once per level and marks warning when jumping straight to over', () => {
    const first = pendingTempBudgetAlerts([over], new Set(), day(12))
    expect(first.alerts.map((a) => a.level)).toEqual(['over'])
    expect(first.keys).toEqual(['temp:trip:over', 'temp:trip:warning'])
    expect(pendingTempBudgetAlerts([over], new Set(first.keys), day(12)).alerts).toEqual([])
  })

  it('never alerts for a finished budget', () => {
    expect(pendingTempBudgetAlerts([over], new Set(), day(20)).alerts).toEqual([])
  })
})
