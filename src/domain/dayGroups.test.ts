import { dayLabel, groupByDay } from './dayGroups'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()
const tx = (id: string, type: 'income' | 'expense' | 'transfer', amount: number, date: number) => ({ id, type, amount, date })

describe('groupByDay', () => {
  it('groups by calendar day and keeps the input order', () => {
    const groups = groupByDay([
      tx('a', 'expense', 100, at(2026, 12, 6, 18)),
      tx('b', 'expense', 200, at(2026, 12, 6, 9)),
      tx('c', 'income', 300, at(2026, 12, 3)),
    ])
    expect(groups.map((g) => g.txs.map((t) => t.id))).toEqual([['a', 'b'], ['c']])
    expect(groups[0]!.day).toBe(new Date(2026, 11, 6).getTime())
  })

  it('nets income minus expenses in minor units', () => {
    const day = at(2026, 12, 6)
    const [group] = groupByDay([tx('a', 'expense', 800, day), tx('b', 'expense', 22, day), tx('c', 'income', 500, day)])
    expect(group).toMatchObject({ net: -322, hasNet: true })
  })

  it('counts transfers as zero', () => {
    const day = at(2026, 12, 6)
    const [group] = groupByDay([tx('a', 'transfer', 5000, day), tx('b', 'income', 500, day)])
    expect(group).toMatchObject({ net: 500, hasNet: true })
  })

  it('has no total on a day with only transfers', () => {
    const [group] = groupByDay([tx('a', 'transfer', 5000, at(2026, 12, 6))])
    expect(group).toMatchObject({ net: 0, hasNet: false })
  })
})

describe('dayLabel', () => {
  const now = at(2026, 12, 6)

  it('names today and yesterday', () => {
    expect(dayLabel(at(2026, 12, 6, 1), now)).toBe('Today')
    expect(dayLabel(at(2026, 12, 5, 23), now)).toBe('Yesterday')
  })

  it('shows weekday, day and month within the current year', () => {
    expect(dayLabel(at(2026, 12, 3), now)).toBe('Thu, 3 Dec')
  })

  it('adds the year for other years', () => {
    expect(dayLabel(at(2025, 12, 3), now)).toBe('Wed, 3 Dec 2025')
  })
})
