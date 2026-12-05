import { clsx } from 'clsx'
import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Target } from 'lucide-react'
import { useMemo, useState } from 'react'
import { db } from '@/db/db'
import { useBalances, useCategoryMap, useTransactions } from '@/db/hooks'
import { deleteGoal } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { goalForecast, monthlyPicture, type GoalForecast, type MonthlyPicture } from '@/domain/insights'
import { formatMoney } from '@/domain/money'
import type { Goal } from '@/domain/types'
import { categoryFill } from '@/ui/categoryColors'
import { Navigate } from 'react-router'
import { BigAmount, Button, IconTile } from '@/ui/primitives'
import { GoalForm } from './GoalForm'
import { AiPlanSection } from './AiPlanSection'

/** `/plan` lives on the Budgets tab now, as its "Goals & plan" view. */
export function PlanPage() {
  return <Navigate to="/budgets?view=plan" replace />
}

/** The monthly picture, goals with their forecast, and the plan from Claude. Shown inside Budgets. */
export function PlanView() {
  const { baseCurrency } = useSettings()
  const txs = useTransactions()
  const goals = useLiveQuery(() => db.goals.toArray().then((g) => g.sort((a, b) => a.createdAt - b.createdAt)), [])
  const { byAccount, accounts } = useBalances()
  const [now] = useState(() => Date.now())
  const picture = useMemo(() => monthlyPicture(txs, now), [txs, now])
  /** `false` = not adding; a string = the form is open, pre-filled with that name. */
  const [adding, setAdding] = useState<string | false>(false)

  const forecasts = useMemo(
    () => (goals ?? []).map((g) => ({ goal: g, forecast: goalForecast(g, g.accountId ? (byAccount.get(g.accountId) ?? 0) : 0, picture.left, now) })),
    [goals, byAccount, picture.left, now],
  )

  return (
    <>
      <MonthCard picture={picture} currency={baseCurrency} />

      <section className="mt-7" aria-labelledby="goals-heading">
        <div className="flex items-center justify-between">
          <h2 id="goals-heading" className="text-lg font-semibold">Goals</h2>
          {adding === false && (goals?.length ?? 0) > 0 && (
            <Button variant="gain" className="h-10 px-4 text-sm" onClick={() => setAdding('')}>
              <Plus className="size-4" /> New goal
            </Button>
          )}
        </div>
        {adding !== false && (
          <div className="mt-3">
            <GoalForm key={adding} initialName={adding} currency={baseCurrency} onDone={() => setAdding(false)} />
          </div>
        )}
        <div className="mt-3 space-y-3">
          {goals?.length === 0 && adding === false && <GoalStarter onStart={() => setAdding('')} />}
          {forecasts.map(({ goal, forecast }) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              forecast={forecast}
              left={picture.left}
              accountName={accounts.find((a) => a.id === goal.accountId)?.name}
              shared={Boolean(goal.accountId) && (goals ?? []).some((g) => g.id !== goal.id && g.accountId === goal.accountId)}
              currency={baseCurrency}
            />
          ))}
        </div>
      </section>

      <AiPlanSection picture={picture} forecasts={forecasts} />
    </>
  )
}

/** Empty state for goals: the whole card starts a new goal. */
function GoalStarter({ onStart }: { onStart: () => void }) {
  return (
    <button
      type="button"
      onClick={onStart}
      className="flex w-full items-center gap-4 rounded-card bg-surface p-4 text-left active:bg-chip focus-visible:outline-2 focus-visible:outline-ink"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-tile bg-gain-soft text-ink">
        <Target className="size-6" aria-hidden strokeWidth={2.25} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Add your first goal</span>
        <span className="block text-sm text-muted">See when you get there at today's pace</span>
      </span>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gain-soft text-ink" aria-hidden>
        <Plus className="size-5" />
      </span>
    </button>
  )
}

function MonthCard({ picture: p, currency }: { picture: MonthlyPicture; currency: string }) {
  const categories = useCategoryMap()
  if (p.months === 0) {
    return (
      <section className="rounded-card bg-surface p-5" aria-label="Your month">
        <p className="font-semibold">Your monthly picture starts next month</p>
        <p className="mt-1 text-sm text-muted">
          It averages full months of income and spending. Once this month is over, you'll see what is left each month and when you reach each goal.
        </p>
      </section>
    )
  }
  const spentShare = p.income > 0 ? Math.min(1, p.spending / p.income) : 1
  const top = p.byCategory.slice(0, 5)
  const max = top[0]?.average ?? 1
  return (
    <section className="rounded-card bg-surface p-5" aria-label="Your month">
      <p className="text-sm text-muted">Left each month, on average</p>
      <BigAmount minor={p.left} currency={currency} className={clsx('block text-[40px] leading-tight', p.left < 0 && 'text-loss')} />
      {/* Spending (pink) eats into income; the green rest is what's left. */}
      <div className="mt-4 flex h-4 overflow-hidden rounded-full stripes-gain" aria-hidden>
        <div className="h-full rounded-full bg-accent" style={{ width: `${spentShare * 100}%` }} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-muted">Income</dt>
          <dd className="font-bold tabular-nums">{formatMoney(p.income, currency)}</dd>
        </div>
        <div>
          <dt className="text-muted">Spending</dt>
          <dd className="font-bold tabular-nums">{formatMoney(p.spending, currency)}</dd>
        </div>
      </dl>
      {p.debtPayments > 0 && <p className="mt-2 text-sm text-muted">Spending includes {formatMoney(p.debtPayments, currency)} of debt payments.</p>}

      {top.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold">Where it goes</h3>
          <ul className="mt-2 space-y-3">
            {top.map(({ categoryId, average }) => {
              const c = categories.get(categoryId)
              return (
                <li key={categoryId} className="flex items-center gap-3">
                  <IconTile icon={c?.icon} fill={categoryFill(c)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{c?.name ?? 'Deleted category'}</span>
                      <span className="font-semibold tabular-nums">{formatMoney(average, currency)}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full stripes" aria-hidden>
                      <div className="h-full rounded-full bg-accent" style={{ width: `${(average / max) * 100}%` }} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <p className="mt-4 text-xs text-muted">
        Average of {p.months === 1 ? format(p.from!, 'MMMM yyyy') : `${format(p.from!, 'MMM')} to ${format(p.to!, 'MMM yyyy')}`}. Transfers don't count.
      </p>
    </section>
  )
}

function forecastText(goal: Goal, f: GoalForecast, left: number, currency: string): { text: string; tone: 'gain' | 'loss' | 'muted' } {
  if (f.reached) return { text: 'Reached. The target is saved.', tone: 'gain' }
  const eta = f.eta ? format(f.eta, 'MMMM yyyy') : undefined
  if (goal.targetDate !== undefined && f.neededPerMonth !== undefined) {
    const by = format(goal.targetDate, 'MMMM yyyy')
    if (f.onTrack) return { text: `On track for ${by}: it needs ${formatMoney(f.neededPerMonth, currency)} a month and ${formatMoney(left, currency)} is left.`, tone: 'gain' }
    return {
      text: `Needs ${formatMoney(f.neededPerMonth, currency)} a month to make ${by}. ${eta ? `At this pace: ${eta}.` : 'Nothing is left each month right now.'}`,
      tone: 'loss',
    }
  }
  if (eta) return { text: `At this pace you get there in ${eta}.`, tone: 'muted' }
  return { text: "Can't be reached at this pace: spending is at or above income.", tone: 'loss' }
}

function GoalCard(props: { goal: Goal; forecast: GoalForecast; left: number; accountName: string | undefined; shared: boolean; currency: string }) {
  const { goal, forecast: f, currency } = props
  const [editing, setEditing] = useState(false)
  if (editing) {
    return (
      <GoalForm
        goal={goal}
        currency={currency}
        onDone={() => setEditing(false)}
        onRemove={async () => {
          if (confirm(`Remove the goal "${goal.name}"? Your accounts don't change.`)) await deleteGoal(goal.id)
        }}
      />
    )
  }
  const { text, tone } = forecastText(goal, f, props.left, currency)
  return (
    <button type="button" onClick={() => setEditing(true)} className="block w-full rounded-card bg-surface p-4 text-left" aria-label={`${goal.name}, edit goal`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="truncate font-semibold">{goal.name}</p>
        <p className="shrink-0 text-sm font-semibold tabular-nums">{Math.round(f.progress * 100)}%</p>
      </div>
      <p className="text-sm text-muted">
        {formatMoney(f.saved, currency)} of {formatMoney(goal.target, currency)}
        {props.accountName ? ` in ${props.accountName}` : ''}
      </p>
      <div className="mt-3 h-3 overflow-hidden rounded-full stripes" aria-hidden>
        <div className="h-full rounded-full bg-gain" style={{ width: `${f.progress * 100}%` }} />
      </div>
      <p className={clsx('mt-2 text-sm font-medium', tone === 'gain' && 'text-gain-ink', tone === 'loss' && 'text-loss', tone === 'muted' && 'text-ink')}>{text}</p>
      {!goal.accountId && <p className="mt-1 text-sm text-muted">Link the account where you keep this money to track what's saved.</p>}
      {props.shared && <p className="mt-1 text-sm text-muted">Another goal uses the same account; each counts its whole balance.</p>}
    </button>
  )
}
