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
        { category_id: 'food', limit: '1,200.50', reason: 'Cook more' },
        { category_id: 'food', limit: '10', reason: 'duplicate' },
        { category_id: 'old', limit: '50', reason: 'archived' },
        { category_id: 'salary', limit: '50', reason: 'income' },
        { category_id: 'ghost', limit: '50', reason: 'unknown' },
        { category_id: 'food2', limit: 'lots', reason: 'bad amount' },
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
    expect(plan.budgets).toEqual([{ categoryId: 'food', limit: 120_050, reason: 'Cook more' }])
    expect(plan.goals).toEqual([{ goalId: 'trip', monthly: 30_000, month: '2027-06' }])
    expect(plan.tips).toEqual(['a', 'b', 'c', 'd', 'e'])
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
      categories: [{ id: 'food', name: 'Food & Dining', average: 50_000, budget: 45_000 }],
      debts: [{ lender: 'Bank', owed: 1_200_000, monthlyPayment: 45_000, yearlyRatePercent: 12 }],
      goals: [{ id: 'trip', name: 'Trip to Colombia', target: 300_000, saved: 90_000, targetDate: '2027-07-31' }],
    }
    const text = planPrompt(request)
    expect(text).toContain('food | Food & Dining | 500.00 | 450.00')
    expect(text).toContain('Bank | 12000.00 | 450.00 | 12%')
    expect(text).toContain('trip | Trip to Colombia | 3000.00 | 900.00 | 2027-07-31')
    expect(text).toContain('Left each month: 400.00')
  })
})
