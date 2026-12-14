import { z } from 'zod'
import { parseAmount } from './money'
import type { CategoryHistory } from './insights'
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
        action: z
          .enum(['keep', 'trim'])
          .describe('"keep": a need or a fixed cost, the limit covers a normal month with room. "trim": the numbers show real room and the limit is below the average.'),
        limit: z.string().describe('Monthly limit in digits, e.g. "120" or "85.50".'),
        reason: z
          .string()
          .describe('One short sentence with this category\'s own numbers. For "trim": what changes, as a number of purchases or an amount per purchase.'),
      }),
    )
    .describe('A monthly limit for each expense category worth a limit: "trim" lines first, biggest saving first, then "keep" lines.'),
  goals: z
    .array(
      z.object({
        goal_id: z.string().describe('One of the provided goal ids.'),
        monthly: z.string().describe('Amount to put aside for it each month, in digits.'),
        expected_month: z.string().describe('Month it is reached with this plan, as YYYY-MM.'),
      }),
    )
    .describe('For each goal, in the order they should be funded.'),
  tips: z
    .array(z.string())
    .describe('Zero to five tips, one sentence each. Each names a number from this data and one specific action. None is better than a generic one.'),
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
  categories: Array<{ id: string; name: string; average: Minor; budget?: Minor; history?: CategoryHistory }>
  debts: Array<{ lender: string; owed: Minor; monthlyPayment?: Minor; yearlyRatePercent?: number }>
  goals: Array<{ id: string; name: string; target: Minor; saved: Minor; targetDate?: string }>
}

const money = (minor: Minor) => (minor / 100).toFixed(2)

/** One table row: the months one by one, then how the category is bought. Dashes when it had no spending. */
function categoryRow(c: PlanRequest['categories'][number], months: number): string {
  const h = c.history
  const perMonth = h && months > 0 ? String(Math.round((h.purchases / months) * 10) / 10) : '-'
  return [
    c.id,
    c.name,
    h ? h.monthly.map(money).join(', ') : '-',
    money(c.average),
    perMonth,
    h ? money(h.typical) : '-',
    h ? money(h.biggest) : '-',
    h ? money(h.scheduled) : '-',
    c.budget !== undefined ? money(c.budget) : 'none',
  ].join(' | ')
}

/** The user message: plain text tables of aggregates. No transactions, payees, notes or account names. */
export function planPrompt(r: PlanRequest): string {
  const lines = [
    `Currency: ${r.currency}. Plan for ${r.month}. Averages of the last ${r.monthsAveraged} full month(s).`,
    `Average monthly income: ${money(r.income)}. Average monthly spending: ${money(r.spending)}. Left each month: ${money(r.left)}.`,
    '',
    'Expense categories (id | name | total of each month, oldest first | average per month | purchases per month | typical purchase | biggest purchase | on a schedule per month | current monthly budget):',
    ...r.categories.map((c) => categoryRow(c, r.monthsAveraged)),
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

export const PLAN_SYSTEM = `You are helping one person plan next month's spending limits in their personal budget app. They read your plan on their phone and choose which limits to apply. You see aggregates only: for each expense category, the total of each recent month, how many purchases a month, the typical and the biggest purchase, and how much of it is on a schedule (rent, subscriptions, instalments).

What a limit does in this app: it is a category's ceiling for the month. The app alerts the person at 80% of it and again when they go over. A limit set below what they normally need saves nothing: it alerts them every month for living their life, and they stop trusting the alerts. A good limit alerts only when a month is going unusually.

Most spending is not a choice in the short term. Someone who drives has to buy fuel. Rent, groceries, utilities, health, insurance, school, childcare, commuting, and anything on a schedule work the same way. Never propose spending less on these and never present them as where the savings come from. Give them action "keep", with a limit that covers a normal month with room: around the highest of the recent months, rounded up to a round number, so that only an unusual month triggers the alert. When one month sits far above the others it was probably a one-off (a repair, a yearly bill): do not build the limit around it, and say so in the reason.

Use action "trim" only where the numbers show real room and you can say what would change:
- the category is a choice by nature (eating out, delivery, entertainment, shopping, hobbies, subscriptions), or
- it has been growing month over month, or
- it is made of many small purchases, where a few fewer a month is a real option.
A trim is a number of purchases or an amount per purchase, never a wish. "22 purchases a month at about 9 each; 16 would free 54" helps. "Spend less on restaurants" does not. Keep trims modest: more than about a quarter off in one month rarely sticks, and never go below the part that is on a schedule. When the name and the pattern do not tell you whether a category is a need or a choice, treat it as a need.

If the trims do not free enough for the debts and goals, say so plainly in the summary instead of squeezing needs. The honest options are a later goal date, a smaller monthly amount, or more income. A plan that frees a small real amount beats one that frees a large imaginary one.

Other rules:
- Propose limits only for the given expense category ids. Leave out categories too small or too irregular to be worth a limit.
- Never put a limit on a catch-all category ("Other", "Miscellaneous", "Uncategorized" and the like): nobody can act on a limit for spending they cannot name. If a catch-all holds a meaningful share of the month, say in the summary how much goes there unsorted and that sorting it into real categories comes before any limit.
- Debt payments are fixed: a debt-payment category is always "keep", never below what the debts require each month.
- Say in what order to fund things: usually high-interest debt first, then goals by date and size.
- The numbers must add up. Count "keep" categories at their average (the limit includes room that is not expected to be spent), "trim" categories at their limit, and categories without a limit at their average. Income minus that total must cover what you assign to goals, and each goal's expected month must follow from its monthly amount and what is still missing.
- Tips are optional. Give one only when it names a number from this person's data and one specific action. No general money advice, and nothing about spending less on a need.
- Be specific and kind, never preachy. Write in English. Amounts in digits without currency symbols.`

export interface PlanBudgetLine {
  categoryId: string
  limit: Minor
  reason: string
  /** Absent on plans stored before the model said which limits keep a need and which trim. */
  action?: 'keep' | 'trim'
}

export const StoredPlanSchema = z.object({
  createdAt: z.number(),
  month: z.string(),
  summary: z.string(),
  budgets: z.array(z.object({ categoryId: z.string(), limit: z.number().int().positive(), reason: z.string(), action: z.enum(['keep', 'trim']).optional() })),
  goals: z.array(z.object({ goalId: z.string(), monthly: z.number().int().nonnegative(), month: z.string() })),
  tips: z.array(z.string()),
})
export type BudgetPlan = z.infer<typeof StoredPlanSchema>

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * Keep only what matches on-device data: active expense categories, existing goals, valid amounts and months.
 * With `spend`, limits are also held to what the category really costs: a "keep" limit is never below its
 * average, a "trim" never below its scheduled part, and a "trim" that doesn't end below the average is a "keep".
 */
export function validatePlan(
  out: PlanOutput,
  ctx: {
    categories: readonly Pick<Category, 'id' | 'kind' | 'archived'>[]
    goalIds: readonly string[]
    month: string
    now: number
    spend?: ReadonlyMap<string, { average: Minor; scheduled: Minor }>
  },
): BudgetPlan {
  const expense = new Set(ctx.categories.filter((c) => c.kind === 'expense' && !c.archived).map((c) => c.id))
  const seen = new Set<string>()
  const budgets: PlanBudgetLine[] = []
  for (const b of out.budgets) {
    const parsed = parseAmount(b.limit)
    if (!expense.has(b.category_id) || seen.has(b.category_id) || parsed === null || parsed <= 0) continue
    seen.add(b.category_id)
    const spend = ctx.spend?.get(b.category_id)
    const floor = spend ? (b.action === 'keep' ? spend.average : spend.scheduled) : 0
    const limit = Math.max(parsed, floor)
    const action = b.action === 'trim' && spend && limit >= spend.average ? 'keep' : b.action
    budgets.push({ categoryId: b.category_id, limit, reason: b.reason.trim().slice(0, 200), action })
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
