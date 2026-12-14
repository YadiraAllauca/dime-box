import { planPrompt, validatePlan, type PlanOutput, type PlanRequest } from './budgetPlan'

const categories = [
  { id: 'food', kind: 'expense' as const, archived: false },
  { id: 'old', kind: 'expense' as const, archived: true },
  { id: 'salary', kind: 'income' as const, archived: false },
]
const ctx = { categories, goalIds: ['trip'], month: '2027-01', now: 1 }

describe('validatePlan', () => {
  it('keeps only active expense categories, valid amounts and known goals', () => {
    const out: PlanOutput = {
      summary: '  Cut eating out.  ',
      budgets: [
        { category_id: 'food', action: 'trim', limit: '1,200.50', reason: 'Cook more' },
        { category_id: 'food', action: 'trim', limit: '10', reason: 'duplicate' },
        { category_id: 'old', action: 'trim', limit: '50', reason: 'archived' },
        { category_id: 'salary', action: 'trim', limit: '50', reason: 'income' },
        { category_id: 'ghost', action: 'trim', limit: '50', reason: 'unknown' },
        { category_id: 'food2', action: 'trim', limit: 'lots', reason: 'bad amount' },
      ],
      goals: [
        { goal_id: 'trip', monthly: '300', expected_month: '2027-06' },
        { goal_id: 'house', monthly: '100', expected_month: '2030-01' },
        { goal_id: 'trip', monthly: '1', expected_month: 'soon' },
      ],
      tips: ['a', ' ', 'b', 'c', 'd', 'e', 'f'],
    }
    const plan = validatePlan(out, ctx)
    expect(plan.summary).toBe('Cut eating out.')
    expect(plan.budgets).toEqual([{ categoryId: 'food', limit: 120_050, reason: 'Cook more', action: 'trim' }])
    expect(plan.goals).toEqual([{ goalId: 'trip', monthly: 30_000, month: '2027-06' }])
    expect(plan.tips).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})

describe('validatePlan with what each category costs', () => {
  const cats = ['fuel', 'out', 'rent', 'gym'].map((id) => ({ id, kind: 'expense' as const, archived: false }))
  const spend = new Map([
    ['fuel', { average: 15_000, scheduled: 0 }],
    ['out', { average: 30_000, scheduled: 0 }],
    ['rent', { average: 60_000, scheduled: 60_000 }],
    ['gym', { average: 4_000, scheduled: 0 }],
  ])
  const plan = validatePlan(
    {
      summary: 's',
      budgets: [
        { category_id: 'fuel', action: 'keep', limit: '120', reason: 'cut fuel' },
        { category_id: 'out', action: 'trim', limit: '240', reason: '16 meals instead of 22' },
        { category_id: 'rent', action: 'trim', limit: '500', reason: 'cheaper rent' },
        { category_id: 'gym', action: 'trim', limit: '45', reason: 'not a cut' },
      ],
      goals: [],
      tips: [],
    },
    { categories: cats, goalIds: [], month: '2027-01', now: 1, spend },
  )
  const line = (id: string) => plan.budgets.find((b) => b.categoryId === id)

  it('never puts a kept need below what it costs in a normal month', () => {
    expect(line('fuel')).toMatchObject({ limit: 15_000, action: 'keep' })
  })
  it('leaves a real trim alone', () => {
    expect(line('out')).toMatchObject({ limit: 24_000, action: 'trim' })
  })
  it('never trims below the scheduled part, and a trim that saves nothing is a keep', () => {
    expect(line('rent')).toMatchObject({ limit: 60_000, action: 'keep' })
    expect(line('gym')).toMatchObject({ limit: 4_500, action: 'keep' })
  })
})

describe('planPrompt', () => {
  it('sends aggregates only', () => {
    const request: PlanRequest = {
      currency: 'USD',
      month: '2027-01',
      monthsAveraged: 3,
      income: 200_000,
      spending: 160_000,
      left: 40_000,
      categories: [
        { id: 'food', name: 'Food & Dining', average: 50_000, budget: 45_000, history: { monthly: [40_000, 50_000, 60_000], purchases: 66, typical: 900, biggest: 4_500, scheduled: 0 } },
        { id: 'gifts', name: 'Gifts', average: 0, budget: 2_000 },
      ],
      debts: [{ lender: 'Bank', owed: 1_200_000, monthlyPayment: 45_000, yearlyRatePercent: 12 }],
      goals: [{ id: 'trip', name: 'Trip to Colombia', target: 300_000, saved: 90_000, targetDate: '2027-07-31' }],
    }
    const text = planPrompt(request)
    expect(text).toContain('food | Food & Dining | 400.00, 500.00, 600.00 | 500.00 | 22 | 9.00 | 45.00 | 0.00 | 450.00')
    expect(text).toContain('gifts | Gifts | - | 0.00 | - | - | - | - | 20.00')
    expect(text).toContain('Bank | 12000.00 | 450.00 | 12%')
    expect(text).toContain('trip | Trip to Colombia | 3000.00 | 900.00 | 2027-07-31')
    expect(text).toContain('Left each month: 400.00')
  })
})
