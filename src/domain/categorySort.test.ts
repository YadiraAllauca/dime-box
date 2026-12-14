import { isCatchAll, normalizePayee, sortGroups, sortPrompt, unsortedShare, validateSort, type SortOutput } from './categorySort'

const cat = (id: string, name: string, kind: 'expense' | 'income' = 'expense', archived = false) => ({ id, name, kind, archived })
const categories = [
  cat('other', 'Other Expense'),
  cat('otherIn', 'Other Income', 'income'),
  cat('transport', 'Transport'),
  cat('subs', 'Subscriptions'),
  cat('salary', 'Salary', 'income'),
  cat('old', 'Old Stuff', 'expense', true),
]
let n = 0
const tx = (payee: string, amount: number, categoryId = 'other', extra: Record<string, unknown> = {}) => ({
  id: `t${++n}`,
  type: 'expense' as const,
  amount,
  date: new Date(2026, 9, 10 + (n % 15), 12).getTime(),
  categoryId,
  payee,
  ...extra,
})

describe('isCatchAll and normalizePayee', () => {
  it('spots catch-all names in English and Spanish', () => {
    expect(['Other Expense', 'Other Income', 'Misc', 'Otros', ' Uncategorized'].every((name) => isCatchAll({ name }))).toBe(true)
    expect(['Transport', 'Mother care', 'Generalist'].some((name) => isCatchAll({ name }))).toBe(false)
  })
  it('makes statement descriptors of one payee equal', () => {
    expect(normalizePayee('UBER *TRIP 8842 HELP.UBER.COM')).toBe(normalizePayee('Uber trip'))
    expect(normalizePayee('Café Ñandú #12')).toBe('cafe nandu')
    expect(normalizePayee('  4421 ')).toBe('')
  })
})

describe('sortGroups', () => {
  const txs = [
    tx('UBER *TRIP 8842', 500),
    tx('Uber trip', 700),
    tx('Uber Trip', 900),
    tx('Uber trip', 800, 'transport'),
    tx('Uber trip', 800, 'transport'),
    tx('Netflix', 1_500),
    tx('', 999),
    tx('Bank loan', 5_000, 'other', { debtId: 'd' }),
    tx('Lent to Ana', 5_000, 'other', { loanId: 'l' }),
    { ...tx('Odd job', 20_000, 'otherIn'), type: 'income' as const },
    { ...tx('Moved', 1, 'other'), type: 'transfer' as const },
  ]
  const groups = sortGroups(txs, categories)

  it('groups catch-all movements by payee, biggest first, leaving out debts, loans, transfers and nameless ones', () => {
    expect(groups.map((g) => [g.key, g.type, g.label, g.txIds.length, g.total])).toEqual([
      ['g1', 'income', 'Odd job', 1, 20_000],
      ['g2', 'expense', 'Uber Trip', 3, 2_100],
      ['g3', 'expense', 'Netflix', 1, 1_500],
    ])
    expect(groups[1]).toMatchObject({ typical: 700, firstMonth: '2026-10', lastMonth: '2026-10' })
  })

  it('already knows a payee the user sorted before', () => {
    expect(groups[1]!.knownCategoryId).toBe('transport')
    expect(groups[2]!.knownCategoryId).toBeUndefined()
  })

  it('does not call a split payee a habit', () => {
    const split = sortGroups([tx('Amazon', 100), tx('Amazon', 100, 'transport'), tx('Amazon', 100, 'subs')], categories)
    expect(split[0]!.knownCategoryId).toBeUndefined()
  })

  it('sends groups and categories only', () => {
    const text = sortPrompt({ currency: 'USD', groups, categories: categories.filter((c) => !isCatchAll(c) && !c.archived), icons: ['bus'] })
    expect(text).toContain('g2 | expense | Uber Trip | 3 | 21.00 | 7.00 | 2026-10 | 2026-10')
    expect(text).toContain('transport | expense | Transport')
    expect(text).not.toContain('Other Expense')
    expect(text).not.toContain('Bank loan')
  })
})

describe('validateSort', () => {
  const groups = sortGroups([tx('Uber', 500), tx('Netflix', 1_500), tx('Spotify', 900), { ...tx('Odd job', 20_000, 'otherIn'), type: 'income' as const }], categories)
  const key = (label: string) => groups.find((g) => g.label === label)!.key
  const run = (out: SortOutput) => validateSort(out, { groups, categories, icons: ['bus', 'car'] })

  it('keeps valid targets and drops wrong kinds, catch-alls, archived, unknown and "leave"', () => {
    const p = run({
      new_categories: [],
      assignments: [
        { group: key('Uber'), target: 'transport' },
        { group: key('Uber'), target: 'subs' },
        { group: key('Netflix'), target: 'salary' },
        { group: key('Spotify'), target: 'other' },
        { group: key('Odd job'), target: 'leave' },
        { group: 'g99', target: 'transport' },
        { group: key('Odd job'), target: 'old' },
      ],
    })
    expect([...p.targets]).toEqual([[key('Uber'), 'transport']])
  })

  it('creates a new category once, reuses an existing name, and drops unused or catch-all ones', () => {
    const p = run({
      new_categories: [
        { key: 'n1', name: ' Rides ', kind: 'expense', icon: 'car' },
        { key: 'n2', name: 'rides', kind: 'expense', icon: 'nope' },
        { key: 'n3', name: 'subscriptions', kind: 'expense', icon: 'bus' },
        { key: 'n4', name: 'Unused', kind: 'expense', icon: 'bus' },
        { key: 'n5', name: 'Misc', kind: 'expense', icon: 'bus' },
        { key: 'n6', name: 'Side Jobs', kind: 'income', icon: 'nope' },
      ],
      assignments: [
        { group: key('Uber'), target: 'n2' },
        { group: key('Netflix'), target: 'n3' },
        { group: key('Spotify'), target: 'n5' },
        { group: key('Odd job'), target: 'n6' },
      ],
    })
    expect(p.newCategories).toEqual([
      { key: 'new:1', name: 'Rides', kind: 'expense', icon: 'car' },
      { key: 'new:3', name: 'Side Jobs', kind: 'income', icon: 'circle-ellipsis' },
    ])
    expect(Object.fromEntries(p.targets)).toEqual({ [key('Uber')]: 'new:1', [key('Netflix')]: 'subs', [key('Odd job')]: 'new:3' })
  })
})

describe('unsortedShare', () => {
  it('adds up what sits in catch-all categories', () => {
    const by = [{ categoryId: 'other', average: 30_000 }, { categoryId: 'transport', average: 130_000 }]
    expect(unsortedShare(by, 160_000, categories)).toEqual({ amount: 30_000, share: 30_000 / 160_000 })
    expect(unsortedShare(by, 0, categories).share).toBe(0)
  })
})
