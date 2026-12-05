import { z } from 'zod'
import { parseAmount } from './money'
import type { Category, Minor } from './types'

/**
 * Next month's plan from Claude: what is sent (aggregates only), what comes back,
 * and how it is checked against on-device data before it is shown.
 */

/** What Claude returns. Amounts are strings so they go through our money parser, never floats. */
export const PlanOutputSchema = z.object({
  summary: z.string().describe('Two or three sentences: the situation and the main change proposed.'),
  budgets: z
    .array(
      z.object({
        category_id: z.string().describe('One of the provided expense category ids.'),
        limit: z.string().describe('Monthly limit in digits, e.g. "120" or "85.50".'),
        reason: z.string().describe('One short sentence: why this limit.'),
      }),
    )
    .describe('A monthly limit for each expense category worth budgeting, biggest savings first.'),
  goals: z
    .array(
      z.object({
        goal_id: z.string().describe('One of the provided goal ids.'),
        monthly: z.string().describe('Amount to put aside for it each month, in digits.'),
        expected_month: z.string().describe('Month it is reached with this plan, as YYYY-MM.'),
      }),
    )
    .describe('For each goal, in the order they should be funded.'),
  tips: z.array(z.string()).describe('Up to five concrete habits to change, each one sentence.'),
})
export type PlanOutput = z.infer<typeof PlanOutputSchema>

export interface PlanRequest {
  currency: string
  /** Month being planned, YYYY-MM. */
  month: string
  monthsAveraged: number
  income: Minor
  spending: Minor
  left: Minor
  categories: Array<{ id: string; name: string; average: Minor; budget?: Minor }>
  debts: Array<{ lender: string; owed: Minor; monthlyPayment?: Minor; yearlyRatePercent?: number }>
  goals: Array<{ id: string; name: string; target: Minor; saved: Minor; targetDate?: string }>
}

const money = (minor: Minor) => (minor / 100).toFixed(2)

/** The user message: plain text tables of aggregates. No transactions, payees, notes or account names. */
export function planPrompt(r: PlanRequest): string {
  const lines = [
    `Currency: ${r.currency}. Plan for ${r.month}. Averages of the last ${r.monthsAveraged} full month(s).`,
    `Average monthly income: ${money(r.income)}. Average monthly spending: ${money(r.spending)}. Left each month: ${money(r.left)}.`,
    '',
    'Expense categories (id | name | average per month | current monthly budget):',
    ...r.categories.map((c) => `${c.id} | ${c.name} | ${money(c.average)} | ${c.budget !== undefined ? money(c.budget) : 'none'}`),
    '',
    'Debts (lender | owed | monthly payment | yearly interest):',
    ...(r.debts.length
      ? r.debts.map((d) => `${d.lender} | ${money(d.owed)} | ${d.monthlyPayment !== undefined ? money(d.monthlyPayment) : 'none'} | ${d.yearlyRatePercent !== undefined ? `${d.yearlyRatePercent}%` : 'none'}`)
      : ['none']),
    '',
    'Goals (id | name | target | saved | target date):',
    ...(r.goals.length ? r.goals.map((g) => `${g.id} | ${g.name} | ${money(g.target)} | ${money(g.saved)} | ${g.targetDate ?? 'none'}`) : ['none']),
  ]
  return lines.join('\n')
}

export const PLAN_SYSTEM = `You are a practical household budget coach. From a household's monthly averages, debts and savings goals, propose next month's budgets.
Rules:
- Propose monthly limits only for the given expense category ids. Keep essentials (housing, utilities, groceries, health, transport to work) realistic; find the savings in discretionary spending.
- Debt payments are fixed: never budget a debt-payment category below what the debts require each month.
- The goal is to free money each month for the debts and goals. Say in what order: usually high-interest debt first, then goals by date and size.
- Be specific and kind, never preachy. Numbers must add up: income minus the proposed limits should cover what you assign to goals.
- Write in English. Amounts in digits without currency symbols.`

export interface PlanBudgetLine {
  categoryId: string
  limit: Minor
  reason: string
}

export const StoredPlanSchema = z.object({
  createdAt: z.number(),
  month: z.string(),
  summary: z.string(),
  budgets: z.array(z.object({ categoryId: z.string(), limit: z.number().int().positive(), reason: z.string() })),
  goals: z.array(z.object({ goalId: z.string(), monthly: z.number().int().nonnegative(), month: z.string() })),
  tips: z.array(z.string()),
})
export type BudgetPlan = z.infer<typeof StoredPlanSchema>

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/** Keep only what matches on-device data: active expense categories, existing goals, valid amounts and months. */
export function validatePlan(
  out: PlanOutput,
  ctx: { categories: readonly Pick<Category, 'id' | 'kind' | 'archived'>[]; goalIds: readonly string[]; month: string; now: number },
): BudgetPlan {
  const expense = new Set(ctx.categories.filter((c) => c.kind === 'expense' && !c.archived).map((c) => c.id))
  const seen = new Set<string>()
  const budgets: PlanBudgetLine[] = []
  for (const b of out.budgets) {
    const limit = parseAmount(b.limit)
    if (!expense.has(b.category_id) || seen.has(b.category_id) || limit === null || limit <= 0) continue
    seen.add(b.category_id)
    budgets.push({ categoryId: b.category_id, limit, reason: b.reason.trim().slice(0, 200) })
  }
  const goalIds = new Set(ctx.goalIds)
  const goals = out.goals.flatMap((g) => {
    const monthly = parseAmount(g.monthly)
    if (!goalIds.has(g.goal_id) || monthly === null || monthly < 0 || !MONTH.test(g.expected_month)) return []
    goalIds.delete(g.goal_id)
    return [{ goalId: g.goal_id, monthly, month: g.expected_month }]
  })
  return {
    createdAt: ctx.now,
    month: ctx.month,
    summary: out.summary.trim().slice(0, 600),
    budgets,
    goals,
    tips: out.tips.map((t) => t.trim()).filter(Boolean).slice(0, 5),
  }
}
