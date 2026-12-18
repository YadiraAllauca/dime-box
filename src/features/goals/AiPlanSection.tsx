import { clsx } from 'clsx'
import { addMonths, format } from 'date-fns'
import { Check, Flag, Lightbulb, Loader2, Repeat, ShieldCheck, Sparkles, Target, TrendingDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useBudgets, useCategories, useCategoryMap } from '@/db/hooks'
import { saveBudget } from '@/db/repo'
import { setSetting, useSettings } from '@/db/settings'
import { StoredPlanSchema, validatePlan, type BudgetPlan, type PlanRequest } from '@/domain/budgetPlan'
import { unsortedShare } from '@/domain/categorySort'
import { formatMoney } from '@/domain/money'
import { AiNotConfiguredError } from '@/features/ai/errors'
import { useDebts } from '@/features/debts/useDebts'
import { categoryFill } from '@/ui/categoryColors'
import { Button, IconTile } from '@/ui/primitives'
import { usePlanInputs } from './usePlanInputs'

/** "Plan next month with Claude": ask, review the proposed limits, apply the ones you keep. */
export function AiPlanSection() {
  const { picture, history, forecasts } = usePlanInputs()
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
  const unsorted = unsortedShare(picture.byCategory, picture.spending, categories)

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
          .map((c) => {
            const parent = c.parentId ? categoryMap.get(c.parentId)?.name : undefined
            const h = history.get(c.id)
            return {
              id: c.id,
              name: parent ? `${parent} > ${c.name}` : c.name,
              average: average.get(c.id) ?? 0,
              ...(currentBudget.has(c.id) ? { budget: currentBudget.get(c.id)! } : {}),
              ...(h ? { history: h } : {}),
            }
          }),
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
      const spend = new Map(request.categories.map((c) => [c.id, { average: c.average, scheduled: c.history?.scheduled ?? 0 }]))
      const next = validatePlan(out, { categories, goalIds: forecasts.map(({ goal }) => goal.id), month, now, spend })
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
    <div>
      <div className="rounded-card bg-ink p-5 text-white">
        <p className="flex items-center gap-2 font-semibold">
          <Sparkles className="size-5 text-accent" aria-hidden /> Plan next month with Claude
        </p>
        <Button variant="accent" className="mt-4 w-full" disabled={busy || picture.months === 0} onClick={ask}>
          {busy ? <><Loader2 className="size-5 animate-spin" /> Reading your numbers…</> : plan ? 'Make a new plan' : 'Make my plan'}
        </Button>
        {picture.months === 0 && <p className="mt-2 text-sm text-white/70">After your first full month.</p>}
        {unsorted.share >= 0.1 && (
          <Link to="/sort" className="mt-3 flex items-center justify-between gap-3 rounded-tile bg-white/10 px-4 py-3 text-sm font-semibold">
            <span>{formatMoney(unsorted.amount, settings.baseCurrency)} a month in Other</span>
            <span className="text-accent">Sort first</span>
          </Link>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-[13px] text-white/60">
          <ShieldCheck className="size-4 shrink-0" aria-hidden /> Sends totals only. No movements, payees or accounts.
        </p>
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
            <p className="text-lg font-bold">{format(new Date(`${plan.month}-01T12:00`), 'MMMM yyyy')}</p>
            <p className="mt-1 text-[15px] leading-relaxed">{plan.summary}</p>
          </div>

          {plan.budgets.length > 0 && (
            <div className="rounded-card bg-surface p-2">
              <h3 className="flex items-center gap-2 px-3 pt-3 text-lg font-bold">
                <Repeat className="size-5" aria-hidden /> Monthly limits
              </h3>
              <ul>
                {plan.budgets.map((b) => {
                  const c = categoryMap.get(b.categoryId)
                  const now = currentBudget.get(b.categoryId)
                  const spent = average.get(b.categoryId)
                  const was = now ?? spent
                  const saves = b.action ? (b.action === 'trim' && spent !== undefined && b.limit < spent ? spent - b.limit : 0) : was !== undefined && b.limit < was ? was - b.limit : 0
                  const facts = [spent !== undefined && `Avg ${formatMoney(spent, settings.baseCurrency)}`, now !== undefined && `Now ${formatMoney(now, settings.baseCurrency)}`].filter(Boolean).join(' · ')
                  const on = !unselected.has(b.categoryId)
                  return (
                    <li key={b.categoryId}>
                      <label className="flex items-start gap-3 rounded-tile p-3">
                        <input
                          type="checkbox"
                          className="mt-3.5 size-5 shrink-0 accent-ink"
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
                          <span className="flex items-baseline justify-between gap-2 text-[15px]">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="truncate font-semibold">{c?.name ?? 'Category'}</span>
                              {b.action && (
                                <span className={clsx('shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold', b.action === 'trim' ? 'bg-gain-soft text-gain-ink' : 'bg-ink/5 text-muted')}>
                                  {b.action === 'trim' ? 'Trim' : 'Keep'}
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-[17px] font-bold tabular-nums">{formatMoney(b.limit, settings.baseCurrency)}</span>
                          </span>
                          <span className="flex justify-between gap-2 text-sm tabular-nums">
                            <span className="truncate text-muted">{facts}</span>
                            {saves > 0 && (
                              <span className="flex shrink-0 items-center gap-1 font-bold text-gain-ink">
                                <TrendingDown className="size-4" aria-hidden /> {formatMoney(saves, settings.baseCurrency)}
                              </span>
                            )}
                          </span>
                          <span className="mt-0.5 block text-sm text-muted">{b.reason}</span>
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
              <h3 className="flex items-center gap-2 text-lg font-bold">
                <Target className="size-5" aria-hidden /> Goals
              </h3>
              <ol className="mt-3 space-y-2.5">
                {plan.goals.map((g) => (
                  <li key={g.goalId} className="flex items-center justify-between gap-3 text-[15px]">
                    <span className="min-w-0 truncate font-semibold">{goalNames.get(g.goalId) ?? 'Goal'}</span>
                    <span className="flex shrink-0 items-center gap-3 tabular-nums">
                      <span className="font-bold">{formatMoney(g.monthly, settings.baseCurrency)}/mo</span>
                      <span className="flex items-center gap-1 text-muted">
                        <Flag className="size-4" aria-hidden /> {format(new Date(`${g.month}-01T12:00`), 'MMM yyyy')}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {plan.tips.length > 0 && (
            <div className="rounded-card bg-surface p-5">
              <h3 className="flex items-center gap-2 text-lg font-bold">
                <Lightbulb className="size-5" aria-hidden /> Worth trying
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px]">
                {plan.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-center text-xs text-muted">Made on {format(plan.createdAt, 'd MMM yyyy')}.</p>
        </div>
      )}
    </div>
  )
}
