import { clsx } from 'clsx'
import { format } from 'date-fns'
import { Check, Flag, PiggyBank, Sparkles, Target, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useCategoryMap } from '@/db/hooks'
import { deleteGoal } from '@/db/repo'
import { useSettings } from '@/db/settings'
import type { GoalForecast, MonthlyPicture } from '@/domain/insights'
import { formatMoney } from '@/domain/money'
import type { Goal } from '@/domain/types'
import { categoryFill } from '@/ui/categoryColors'
import { Link, Navigate } from 'react-router'
import { BigAmount, IconTile } from '@/ui/primitives'
import { StartCard } from '@/ui/StartCard'
import { GoalForm } from './GoalForm'
import { usePlanInputs } from './usePlanInputs'

/** `/plan` lives on the Plan tab now, as its "Goals" view. */
export function PlanPage() {
  return <Navigate to="/budgets?view=plan" replace />
}

/** The monthly picture, goals with their forecast, and the plan from Claude. Shown inside Budgets. */
export function PlanView({ adding, setAdding }: { adding: boolean; setAdding: (v: boolean) => void }) {
  const { baseCurrency } = useSettings()
  const { goals, accounts, picture, forecasts } = usePlanInputs()

  const months = picture.months === 0 ? undefined : picture.months === 1 ? format(picture.from!, 'MMM yyyy') : `${format(picture.from!, 'MMM')}–${format(picture.to!, 'MMM')} avg`

  return (
    <>
      <PlanSection id="goals" title="Goals" Icon={Target}>
        {adding && <GoalForm currency={baseCurrency} onDone={() => setAdding(false)} />}
        {goals?.length === 0 && !adding && (
          <StartCard
            title="Set your first goal"
            note="A house, a trip, a safety cushion."
            options={[{ key: 'goal', title: 'Savings goal', body: 'An amount to reach, with or without a date.', Icon: Target, tile: 'bg-gain-soft', onClick: () => setAdding(true) }]}
          />
        )}
        {forecasts.map(({ goal, forecast }) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            forecast={forecast}
            accountName={accounts.find((a) => a.id === goal.accountId)?.name}
            shared={Boolean(goal.accountId) && (goals ?? []).some((g) => g.id !== goal.id && g.accountId === goal.accountId)}
            currency={baseCurrency}
          />
        ))}
      </PlanSection>

      <PlanSection id="month" title="Left each month" Icon={PiggyBank} tag={months}>
        <MonthCard picture={picture} currency={baseCurrency} />
      </PlanSection>

      <Link to="/budgets#plan" className="mt-5 flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 font-semibold text-white">
        <Sparkles className="size-5 text-accent" aria-hidden /> Set limits with Claude
      </Link>
    </>
  )
}

/** A titled block: an icon and a title, with an optional short tag on the right. */
export function PlanSection({ id, title, Icon, tag, children }: { id: string; title: string; Icon: LucideIcon; tag?: string; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-0" aria-labelledby={`plan-${id}`}>
      <div className="flex items-center gap-2 px-0.5">
        <Icon className="size-5" aria-hidden />
        <h2 id={`plan-${id}`} className="text-lg font-bold">{title}</h2>
        {tag && <span className="ml-auto text-[13px] font-semibold text-muted">{tag}</span>}
      </div>
      <div className="mt-2.5 space-y-2.5">{children}</div>
    </section>
  )
}

function MonthCard({ picture: p, currency }: { picture: MonthlyPicture; currency: string }) {
  const categories = useCategoryMap()
  if (p.months === 0) {
    return (
      <section className="rounded-card bg-surface p-5" aria-label="Your month">
        <p className="font-semibold">Ready after this month</p>
        <p className="mt-1 text-sm text-muted">It needs one full month of income and spending. Then you'll see what's left each month and when you reach each goal.</p>
      </section>
    )
  }
  const spentShare = p.income > 0 ? Math.min(1, p.spending / p.income) : 1
  const top = p.byCategory.slice(0, 5)
  const max = top[0]?.average ?? 1
  return (
    <section className="rounded-card bg-surface p-5" aria-label="Your month">
      <BigAmount minor={p.left} currency={currency} className={clsx('block text-[40px] leading-tight', p.left < 0 && 'text-loss')} />
      <dl className="mt-4 flex justify-between gap-3">
        <div>
          <dt className="text-[13px] font-semibold text-muted">Income</dt>
          <dd className="text-[17px] font-bold tabular-nums">{formatMoney(p.income, currency)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-[13px] font-semibold text-muted">Spending</dt>
          <dd className="text-[17px] font-bold tabular-nums">{formatMoney(p.spending, currency)}</dd>
        </div>
      </dl>
      {/* Spending (pink) eats into income; the green rest is what's left. */}
      <div className="mt-2 flex h-3.5 overflow-hidden rounded-full stripes-gain" aria-hidden>
        <div className="h-full rounded-full bg-accent" style={{ width: `${spentShare * 100}%` }} />
      </div>
      {p.debtPayments > 0 && <p className="mt-1.5 text-right text-[13px] text-muted">incl. {formatMoney(p.debtPayments, currency)} debt</p>}

      {top.length > 0 && (
        <ul className="mt-4 space-y-3 border-t border-line pt-4" aria-label="Where it goes">
          {top.map(({ categoryId, average }) => {
            const c = categories.get(categoryId)
            return (
              <li key={categoryId} className="flex items-center gap-3">
                <IconTile icon={c?.icon} fill={categoryFill(c)} />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2 text-[15px]">
                    <span className="truncate font-semibold">{c?.name ?? 'Deleted category'}</span>
                    <span className="font-bold tabular-nums">{formatMoney(average, currency)}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full stripes" aria-hidden>
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(average / max) * 100}%` }} />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** The short arrival label for a goal, plus a note only when the target date is at risk. */
function arrival(goal: Goal, f: GoalForecast, currency: string): { label: string; tone: 'gain' | 'loss' | 'ink'; note?: string } {
  if (f.reached) return { label: 'Reached', tone: 'gain' }
  const eta = f.eta ? format(f.eta, 'MMM yyyy') : undefined
  if (goal.targetDate !== undefined && f.neededPerMonth !== undefined) {
    const by = format(goal.targetDate, 'MMM yyyy')
    if (f.onTrack) return { label: by, tone: 'gain' }
    return { label: eta ?? 'Out of reach', tone: 'loss', note: `Needs ${formatMoney(f.neededPerMonth, currency)} a month for ${by}.` }
  }
  if (eta) return { label: eta, tone: 'ink' }
  return { label: 'Out of reach', tone: 'loss' }
}

function GoalCard(props: { goal: Goal; forecast: GoalForecast; accountName: string | undefined; shared: boolean; currency: string }) {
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
  const { label, tone, note } = arrival(goal, f, currency)
  const Mark = f.reached ? Check : Flag
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="block w-full rounded-card bg-surface p-[18px] text-left"
      aria-label={`${goal.name}${props.accountName ? `, in ${props.accountName}` : ''}, edit goal`}
    >
      <div className="flex items-baseline justify-between gap-3 text-lg font-bold">
        <p className="truncate">{goal.name}</p>
        <p className="shrink-0 tabular-nums">{Math.round(f.progress * 100)}%</p>
      </div>
      <div className="my-2.5 h-3 overflow-hidden rounded-full stripes" aria-hidden>
        <div className="h-full rounded-full bg-gain" style={{ width: `${f.progress * 100}%` }} />
      </div>
      <div className="flex items-center justify-between gap-3 text-[15px]">
        <p className="truncate text-muted tabular-nums">
          <span className="font-bold text-ink">{formatMoney(f.saved, currency)}</span> / {formatMoney(goal.target, currency)}
        </p>
        <p className={clsx('flex shrink-0 items-center gap-1.5 font-bold', tone === 'gain' && 'text-gain-ink', tone === 'loss' && 'text-loss')}>
          <Mark className="size-4" aria-hidden /> {label}
        </p>
      </div>
      {note && <p className="mt-1 text-sm font-medium text-loss">{note}</p>}
      {!goal.accountId && <p className="mt-1 text-sm text-muted">Link the account where you keep this money to track what's saved.</p>}
      {props.shared && <p className="mt-1 text-sm text-muted">Another goal uses the same account; each counts its whole balance.</p>}
    </button>
  )
}
