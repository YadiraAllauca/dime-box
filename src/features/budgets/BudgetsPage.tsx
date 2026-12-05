import { clsx } from 'clsx'
import { format } from 'date-fns'
import { CalendarRange, ChevronRight, CircleAlert, Plus, Repeat, TriangleAlert, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useMemo, useState, type ReactNode } from 'react'
import { useBudgets, useCategoryMap } from '@/db/hooks'
import { saveBudget } from '@/db/repo'
import { useSettings } from '@/db/settings'
import type { BudgetProgress } from '@/domain/ledger'
import { formatMoney, parseAmount } from '@/domain/money'
import type { Budget } from '@/domain/types'
import { CategoryPicker } from '@/features/transactions/CategoryPicker'
import { categoryFill } from '@/ui/categoryColors'
import { BigAmount, Button, Field, IconButton, IconTile, inputClass, Screen, Segmented } from '@/ui/primitives'
import { PlanView } from '@/features/goals/PlanPage'
import { splitTempBudgets } from '@/domain/tempBudgets'
import { STATUS_LABEL } from './statusLabels'
import { TempBudgetCard } from './TempBudgetCard'
import { TempBudgetForm } from './TempBudgetForm'
import { useBudgetProgress, useTempBudgetProgress } from './useBudgetProgress'

const VIEWS = [
  { value: 'budgets', label: 'Budgets' },
  { value: 'plan', label: 'Goals & plan' },
] as const

type AddFlow = 'choose' | 'category' | 'temp' | undefined

/** The Budgets tab: spending limits, and the goals and plan view next to them. */
export function BudgetsPage() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'plan' ? 'plan' : 'budgets'
  /** What the add flow shows: the kind chooser, or one of the two forms. Lives here because the header's + drives it. */
  const [adding, setAdding] = useState<AddFlow>()
  const categoryCount = useBudgetProgress().length
  const tempCount = useTempBudgetProgress().length
  const hasBudgets = categoryCount > 0 || tempCount > 0

  let action
  if (view === 'budgets' && adding) {
    action = (
      <IconButton label="Cancel" onClick={() => setAdding(undefined)}>
        <X className="size-5" />
      </IconButton>
    )
  } else if (view === 'budgets' && hasBudgets) {
    // With no budgets the chooser is already on screen, so there's nothing for + to open.
    action = (
      <IconButton label="New budget" onClick={() => setAdding('choose')}>
        <Plus className="size-5" />
      </IconButton>
    )
  }

  return (
    <Screen title="Budgets" action={action}>
      <Segmented
        label="Budgets view"
        value={view}
        options={VIEWS}
        onChange={(v) => {
          setAdding(undefined)
          setParams(v === 'plan' ? { view: 'plan' } : {}, { replace: true })
        }}
      />
      <div className="mt-5">{view === 'plan' ? <PlanView /> : <BudgetsView adding={adding} setAdding={setAdding} />}</div>
    </Screen>
  )
}

function BudgetsView({ adding, setAdding }: { adding: AddFlow; setAdding: (v: AddFlow) => void }) {
  const { baseCurrency } = useSettings()
  const budgets = useBudgets()
  const categoryMap = useCategoryMap()
  const rows = useBudgetProgress()
  const [monthLabel] = useState(() => format(Date.now(), 'MMMM'))
  const [now] = useState(() => Date.now())
  const temp = splitTempBudgets(useTempBudgetProgress(), now, (p) => p.budget)

  const budgeted = useMemo(() => new Set(budgets.map((b) => b.categoryId)), [budgets])
  const monthly = rows.filter((p) => p.budget.period === 'monthly')
  const limit = monthly.reduce((s, p) => s + p.budget.limit, 0)
  const spent = monthly.reduce((s, p) => s + p.spent, 0)
  const over = rows.filter((p) => p.status === 'over').length
  const warning = rows.filter((p) => p.status === 'warning').length
  const nothingYet = rows.length === 0 && temp.current.length === 0 && temp.finished.length === 0
  // The total only says something new when there are several monthly budgets to add up.
  const showSummary = monthly.length >= 2
  const done = () => setAdding(undefined)

  return (
    <>
      {showSummary && (
        <section className="mb-4 rounded-card bg-accent-soft p-5" aria-label="This month">
          <p className="text-sm text-ink/70">{monthLabel} budgets</p>
          <BigAmount minor={limit - spent} currency={baseCurrency} className="block text-[36px] leading-tight" muted="text-ink/45" />
          <p className="text-sm text-ink/70">
            {limit - spent >= 0 ? 'left' : 'over'} of {formatMoney(limit, baseCurrency)}, {formatMoney(spent, baseCurrency)} spent
          </p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-surface/70" aria-hidden>
            <div className={clsx('h-full rounded-full', spent > limit ? 'bg-loss' : 'bg-accent-ink')} style={{ width: `${Math.min(100, limit ? (spent / limit) * 100 : 0)}%` }} />
          </div>
          {(over > 0 || warning > 0) && (
            <p className="mt-3 flex gap-4 text-sm font-semibold">
              {over > 0 && <span className="flex items-center gap-1 text-loss"><CircleAlert className="size-4" aria-hidden /> {over} over</span>}
              {warning > 0 && <span className="flex items-center gap-1 text-accent-ink"><TriangleAlert className="size-4" aria-hidden /> {warning} almost there</span>}
            </p>
          )}
        </section>
      )}

      {(adding === 'choose' || (nothingYet && !adding)) && (
        <KindChooser title={nothingYet ? 'Set your first budget' : 'New budget'} onPick={setAdding} />
      )}
      {adding === 'category' && (
        <div>
          <BudgetForm budgeted={budgeted} onDone={done} currency={baseCurrency} />
        </div>
      )}
      {adding === 'temp' && (
        <div>
          <TempBudgetForm currency={baseCurrency} onDone={done} />
        </div>
      )}

      {rows.length > 0 && (
        <Section title="By category">
          {rows.map((p) => (
            <BudgetCard
              key={p.budget.id}
              progress={p}
              name={categoryMap.get(p.budget.categoryId)?.name ?? 'Deleted category'}
              fill={categoryFill(categoryMap.get(p.budget.categoryId))}
              icon={categoryMap.get(p.budget.categoryId)?.icon}
              currency={baseCurrency}
            />
          ))}
        </Section>
      )}

      {temp.current.length > 0 && (
        <Section title="Temporary">
          {temp.current.map((p) => (
            <TempBudgetCard key={p.budget.id} progress={p} currency={baseCurrency} now={now} />
          ))}
        </Section>
      )}

      {temp.finished.length > 0 && (
        <Section title="Finished" note="Temporary budgets that have ended. Kept as a record; they can't take new expenses.">
          {temp.finished.map((p) => (
            <TempBudgetCard key={p.budget.id} progress={p} currency={baseCurrency} now={now} />
          ))}
        </Section>
      )}
    </>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="text-lg font-semibold">{title}</h2>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  )
}

const KINDS = [
  {
    kind: 'category',
    title: 'Category budget',
    body: 'A limit for one category that starts again every month or year, like Groceries.',
    Icon: Repeat,
    tile: 'bg-gain-soft',
  },
  {
    kind: 'temp',
    title: 'Temporary budget',
    body: 'A limit for an occasion with a first and last day, like a trip or a party.',
    Icon: CalendarRange,
    tile: 'bg-accent-soft',
  },
] as const

/** The two kinds of budget, side by side in meaning: green repeats, pink has dates. */
function KindChooser({ title, onPick, className }: { title: string; onPick: (kind: 'category' | 'temp') => void; className?: string | undefined }) {
  return (
    <section className={clsx('rounded-card bg-surface p-2', className)} aria-labelledby="kind-title">
      <h2 id="kind-title" className="px-3 pt-3 pb-1 text-lg font-semibold">{title}</h2>
      <p className="px-3 pb-2 text-sm text-muted">You'll get an alert at 80% and when you go over.</p>
      {KINDS.map(({ kind, title: label, body, Icon, tile }) => (
        <button
          key={kind}
          type="button"
          onClick={() => onPick(kind)}
          className="flex w-full items-center gap-4 rounded-tile p-3 text-left active:bg-chip focus-visible:outline-2 focus-visible:outline-ink"
        >
          <span className={clsx('grid size-12 shrink-0 place-items-center rounded-tile text-ink', tile)}>
            <Icon className="size-6" aria-hidden strokeWidth={2.25} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{label}</span>
            <span className="block text-sm text-muted">{body}</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </button>
      ))}
    </section>
  )
}

function BudgetCard({ progress: p, name, fill, icon, currency }: { progress: BudgetProgress; name: string; fill: string; icon: string | undefined; currency: string }) {
  const status = STATUS_LABEL[p.status]
  const StatusIcon = status.icon
  return (
    <Link to={`/budgets/${p.budget.id}`} className={clsx('block rounded-card bg-surface p-4', p.status === 'over' && 'ring-2 ring-loss/40')}>
      <div className="flex items-center gap-4">
        <IconTile icon={icon} fill={fill} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-sm text-muted">
            {formatMoney(p.spent, currency)} of {formatMoney(p.budget.limit, currency)} {p.budget.period === 'monthly' ? 'this month' : 'this year'}
          </p>
        </div>
        <ChevronRight className="size-5 text-muted" aria-hidden />
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full stripes" aria-hidden>
        <div
          className={clsx('h-full rounded-full', p.status === 'over' ? 'bg-loss' : p.status === 'warning' ? 'bg-accent-ink' : 'bg-gain')}
          style={{ width: `${Math.min(100, p.ratio * 100)}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-sm font-semibold">
        <span className={clsx(p.remaining < 0 && 'text-loss')}>
          {p.remaining >= 0 ? `${formatMoney(p.remaining, currency)} left` : `${formatMoney(-p.remaining, currency)} over`}
        </span>
        <span className={clsx('flex items-center gap-1', status.className)}>
          <StatusIcon className="size-4" aria-hidden /> {status.label}
        </span>
      </div>
    </Link>
  )
}

function BudgetForm({ budgeted, onDone, currency }: { budgeted: ReadonlySet<string>; onDone: () => void; currency: string }) {
  const [categoryId, setCategoryId] = useState<string>()
  const [limit, setLimit] = useState('')
  const [period, setPeriod] = useState<Budget['period']>('monthly')
  const [error, setError] = useState<string>()

  async function submit() {
    const value = parseAmount(limit)
    if (!categoryId) return setError('Pick a category.')
    if (!value || value <= 0) return setError('Enter a limit above zero.')
    await saveBudget({ categoryId, limit: value, period })
    onDone()
  }

  return (
    <div className="space-y-4 rounded-card bg-surface p-5">
      <h2 className="text-lg font-semibold">New category budget</h2>
      <CategoryPicker kind="expense" value={categoryId} onChange={setCategoryId} excludeIds={budgeted} onCard />
      <Field label={`Limit (${currency})`}>
        <input className={inputClass} inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="300.00" />
      </Field>
      <Field label="Period">
        <select className={inputClass} value={period} onChange={(e) => setPeriod(e.target.value as Budget['period'])}>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </select>
      </Field>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button variant="ink" onClick={submit}>Save budget</Button>
      </div>
    </div>
  )
}
