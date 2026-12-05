import { clsx } from 'clsx'
import { addMonths, format } from 'date-fns'
import { Check, Loader2, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useBudgets, useCategories, useCategoryMap } from '@/db/hooks'
import { saveBudget } from '@/db/repo'
import { setSetting, useSettings } from '@/db/settings'
import { StoredPlanSchema, validatePlan, type BudgetPlan, type PlanRequest } from '@/domain/budgetPlan'
import type { GoalForecast, MonthlyPicture } from '@/domain/insights'
import { formatMoney } from '@/domain/money'
import type { Goal } from '@/domain/types'
import { AiNotConfiguredError } from '@/features/ai/errors'
import { useDebts } from '@/features/debts/useDebts'
import { categoryFill } from '@/ui/categoryColors'
import { Button, IconTile } from '@/ui/primitives'

/** "Plan next month with Claude": ask, review the proposed limits, apply the ones you keep. */
export function AiPlanSection({ picture, forecasts }: { picture: MonthlyPicture; forecasts: Array<{ goal: Goal; forecast: GoalForecast }> }) {
  const settings = useSettings()
  const categories = useCategories()
  const categoryMap = useCategoryMap()
  const budgets = useBudgets()
  const debts = useDebts()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; needsKey: boolean }>()
  const [unselected, setUnselected] = useState<ReadonlySet<string>>(new Set())
  const [applied, setApplied] = useState<number>()

  const stored = StoredPlanSchema.safeParse(settings.budgetPlan)
  const plan = stored.success ? stored.data : undefined
  const currentBudget = useMemo(() => new Map(budgets.filter((b) => b.period === 'monthly').map((b) => [b.categoryId, b.limit])), [budgets])
  const goalNames = new Map(forecasts.map(({ goal }) => [goal.id, goal.name]))
  const average = new Map(picture.byCategory.map((c) => [c.categoryId, c.average]))

  async function ask() {
    setBusy(true)
    setError(undefined)
    setApplied(undefined)
    try {
      const now = Date.now()
      const month = format(addMonths(now, 1), 'yyyy-MM')
      const expense = categories.filter((c) => c.kind === 'expense' && !c.archived)
      // Only aggregates leave the device: see the "Data leaving the device" note in the design.
      const request: PlanRequest = {
        currency: settings.baseCurrency,
        month,
        monthsAveraged: picture.months,
        income: picture.income,
        spending: picture.spending,
        left: picture.left,
        categories: expense
          .filter((c) => average.has(c.id) || currentBudget.has(c.id))
          .map((c) => ({ id: c.id, name: c.name, average: average.get(c.id) ?? 0, ...(currentBudget.has(c.id) ? { budget: currentBudget.get(c.id)! } : {}) })),
        debts: (debts ?? [])
          .filter((d) => !d.debt.paidOffAt)
          .map(({ debt, status }) => ({
            lender: debt.lender,
            owed: status.owed,
            ...(debt.installment ? { monthlyPayment: debt.installment } : {}),
            ...(debt.rateBps ? { yearlyRatePercent: debt.rateBps / 100 } : {}),
          })),
        goals: forecasts
          .filter(({ forecast }) => !forecast.reached)
          .map(({ goal, forecast }) => ({
            id: goal.id,
            name: goal.name,
            target: goal.target,
            saved: forecast.saved,
            ...(goal.targetDate ? { targetDate: format(goal.targetDate, 'yyyy-MM-dd') } : {}),
          })),
      }
      const { requestPlan } = await import('@/features/ai/planner')
      const out = await requestPlan(request, { apiKey: settings.anthropicApiKey, model: settings.aiModel })
      const next = validatePlan(out, { categories, goalIds: forecasts.map(({ goal }) => goal.id), month, now })
      await setSetting('budgetPlan', next)
      setUnselected(new Set())
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : String(e), needsKey: e instanceof AiNotConfiguredError })
    } finally {
      setBusy(false)
    }
  }

  async function apply(p: BudgetPlan) {
    const chosen = p.budgets.filter((b) => !unselected.has(b.categoryId))
    for (const b of chosen) await saveBudget({ categoryId: b.categoryId, limit: b.limit, period: 'monthly' })
    setApplied(chosen.length)
  }

  const chosenCount = plan ? plan.budgets.filter((b) => !unselected.has(b.categoryId)).length : 0

  return (
    <section className="mt-7" aria-labelledby="plan-heading">
      <div className="rounded-card bg-ink p-5 text-white">
        <h2 id="plan-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="size-5 text-accent" aria-hidden /> Plan next month with Claude
        </h2>
        <p className="mt-1 text-sm text-white/70">
          Claude reads your monthly averages, debts and goals, and proposes a limit for each category so the money reaches your goals sooner. You choose what to apply.
        </p>
        <Button variant="accent" className="mt-4 w-full" disabled={busy || picture.months === 0} onClick={ask}>
          {busy ? <><Loader2 className="size-5 animate-spin" /> Reading your numbers…</> : plan ? 'Make a new plan' : 'Make my plan'}
        </Button>
        {picture.months === 0 && <p className="mt-2 text-sm text-white/70">Available after your first full month of history.</p>}
        <p className="mt-3 text-xs text-white/55">Only monthly totals by category, debt and goal amounts are sent. No individual movements, notes or account names.</p>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-loss">
          {error.message}{' '}
          {error.needsKey && <Link to="/settings" className="underline">Open Settings</Link>}
        </p>
      )}

      {plan && (
        <div className="mt-4 space-y-4">
          <div className="rounded-card bg-accent-soft p-5">
            <p className="text-sm text-ink/70">Plan for {format(new Date(`${plan.month}-01T12:00`), 'MMMM yyyy')}</p>
            <p className="mt-1 text-[15px] leading-relaxed">{plan.summary}</p>
          </div>

          {plan.budgets.length > 0 && (
            <div className="rounded-card bg-surface p-2">
              <h3 className="px-3 pt-3 font-semibold">Monthly limits</h3>
              <ul>
                {plan.budgets.map((b) => {
                  const c = categoryMap.get(b.categoryId)
                  const now = currentBudget.get(b.categoryId)
                  const was = now ?? average.get(b.categoryId)
                  const on = !unselected.has(b.categoryId)
                  return (
                    <li key={b.categoryId}>
                      <label className="flex items-start gap-3 rounded-tile p-3">
                        <input
                          type="checkbox"
                          className="mt-3 size-5 shrink-0 accent-ink"
                          checked={on}
                          onChange={() => {
                            const next = new Set(unselected)
                            if (on) next.add(b.categoryId)
                            else next.delete(b.categoryId)
                            setUnselected(next)
                            setApplied(undefined)
                          }}
                        />
                        <IconTile icon={c?.icon} fill={categoryFill(c)} />
                        <span className="min-w-0 flex-1">
                          <span className="flex justify-between gap-2">
                            <span className="truncate font-medium">{c?.name ?? 'Category'}</span>
                            <span className="shrink-0 font-bold tabular-nums">{formatMoney(b.limit, settings.baseCurrency)}</span>
                          </span>
                          {was !== undefined && (
                            <span className={clsx('block text-sm tabular-nums', b.limit < was ? 'text-gain-ink' : 'text-muted')}>
                              {now !== undefined ? 'Budget now' : 'You spend'} {formatMoney(was, settings.baseCurrency)}
                              {b.limit < was ? `, ${formatMoney(was - b.limit, settings.baseCurrency)} less` : ''}
                            </span>
                          )}
                          <span className="block text-sm text-muted">{b.reason}</span>
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
              <div className="p-3">
                {applied !== undefined ? (
                  <p className="flex items-center justify-center gap-2 rounded-tile bg-gain-soft py-3 font-semibold">
                    <Check className="size-5" aria-hidden /> Applied {applied === 1 ? '1 budget' : `${applied} budgets`}.{' '}
                    <Link to="/budgets" className="underline">See budgets</Link>
                  </p>
                ) : (
                  <Button variant="gain" className="w-full" disabled={chosenCount === 0} onClick={() => apply(plan)}>
                    Apply {chosenCount === 1 ? '1 budget' : `${chosenCount} budgets`}
                  </Button>
                )}
              </div>
            </div>
          )}

          {plan.goals.length > 0 && (
            <div className="rounded-card bg-surface p-5">
              <h3 className="font-semibold">Toward your goals</h3>
              <ol className="mt-2 space-y-2">
                {plan.goals.map((g) => (
                  <li key={g.goalId} className="flex justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium">{goalNames.get(g.goalId) ?? 'Goal'}</span>
                    <span className="shrink-0 tabular-nums text-muted">
                      {formatMoney(g.monthly, settings.baseCurrency)} a month, by {format(new Date(`${g.month}-01T12:00`), 'MMM yyyy')}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {plan.tips.length > 0 && (
            <div className="rounded-card bg-surface p-5">
              <h3 className="font-semibold">Habits to try</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
                {plan.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-center text-xs text-muted">Made on {format(plan.createdAt, 'd MMM yyyy')}.</p>
        </div>
      )}
    </section>
  )
}
