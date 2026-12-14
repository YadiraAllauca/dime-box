import { clsx } from 'clsx'
import { format } from 'date-fns'
import { CalendarRange, ChevronRight, CircleAlert, Plus, Repeat, TriangleAlert, X } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useBudgets, useCategoryMap } from '@/db/hooks'
import { saveBudget } from '@/db/repo'
import { useSettings } from '@/db/settings'
import type { BudgetProgress } from '@/domain/ledger'
import { formatMoney, parseAmount } from '@/domain/money'
import type { Budget } from '@/domain/types'
import { CategoryPicker } from '@/features/transactions/CategoryPicker'
import { categoryFill } from '@/ui/categoryColors'
import { BigAmount, IconButton, IconTile, Screen, Segmented } from '@/ui/primitives'
import { AiPlanSection } from '@/features/goals/AiPlanSection'
import { PlanView } from '@/features/goals/PlanPage'
import { StartCard } from '@/ui/StartCard'
import { AmountField, FormActions, FormCard, FormError, FormGroup, FormSummary } from '@/ui/form'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { splitTempBudgets } from '@/domain/tempBudgets'
import { STATUS_LABEL } from './statusLabels'
import { TempBudgetCard } from './TempBudgetCard'
import { TempBudgetForm } from './TempBudgetForm'
import { useBudgetProgress, useTempBudgetProgress } from './useBudgetProgress'

const VIEWS = [
  { value: 'budgets', label: 'Budgets' },
  { value: 'plan', label: 'Goals' },
] as const

type AddFlow = 'choose' | 'category' | 'temp' | undefined

/** The Plan tab: spending limits (Budgets) and savings goals with Claude's plan (Goals). */
export function BudgetsPage() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'plan' ? 'plan' : 'budgets'
  /** What the add flow shows: the kind chooser, or one of the two forms. Lives here because the header's + drives it. */
  const [adding, setAdding] = useState<AddFlow>()
  const categoryCount = useBudgetProgress().length
  const tempCount = useTempBudgetProgress().length
  const hasBudgets = categoryCount > 0 || tempCount > 0
  const [addingGoal, setAddingGoal] = useState(false)
  const goalCount = useLiveQuery(() => db.goals.count(), []) ?? 0

  // One rule for both views: + adds what you're looking at, and turns into × while the form is open.
  // With nothing yet the start card is already on screen, so there's nothing for + to open.
  const isAdding = view === 'budgets' ? Boolean(adding) : addingGoal
  const hasItems = view === 'budgets' ? hasBudgets : goalCount > 0
  let action
  if (isAdding) {
    action = (
      <IconButton label="Cancel" onClick={() => (view === 'budgets' ? setAdding(undefined) : setAddingGoal(false))}>
        <X className="size-5" />
      </IconButton>
    )
  } else if (hasItems) {
    action = (
      <IconButton label={view === 'budgets' ? 'New budget' : 'New goal'} onClick={() => (view === 'budgets' ? setAdding('choose') : setAddingGoal(true))}>
        <Plus className="size-5" />
      </IconButton>
    )
  }

  return (
    <Screen title="Plan" action={action}>
      <Segmented
        label="Plan view"
        value={view}
        options={VIEWS}
        onChange={(v) => {
          setAdding(undefined)
          setAddingGoal(false)
          setParams(v === 'plan' ? { view: 'plan' } : {}, { replace: true })
        }}
      />
      <div className="mt-5">{view === 'plan' ? <PlanView adding={addingGoal} setAdding={setAddingGoal} /> : <BudgetsView adding={adding} setAdding={setAdding} />}</div>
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
  // "Set limits with Claude" in Goals lands here, at the plan.
  const planRef = useRef<HTMLDivElement>(null)
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#plan') planRef.current?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <>
      {(adding === 'choose' || (nothingYet && !adding)) && (
        <div className="mb-4">
          <KindChooser title={nothingYet ? 'Set your first budget' : 'New budget'} onPick={setAdding} />
        </div>
      )}
      {adding === 'category' && (
        <div className="mb-4">
          <BudgetForm budgeted={budgeted} onDone={done} currency={baseCurrency} />
        </div>
      )}
      {adding === 'temp' && (
        <div className="mb-4">
          <TempBudgetForm currency={baseCurrency} onDone={done} />
        </div>
      )}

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

      <div ref={planRef} id="plan" className="mt-7 scroll-mt-4">
        <AiPlanSection />
      </div>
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
function KindChooser({ title, onPick }: { title: string; onPick: (kind: 'category' | 'temp') => void }) {
  return (
    <StartCard
      title={title}
      note="You'll get an alert at 80% and when you go over."
      options={KINDS.map(({ kind, title: label, body, Icon, tile }) => ({ key: kind, title: label, body, Icon, tile, onClick: () => onPick(kind) }))}
    />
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

const PERIODS = [
  { value: 'monthly', label: 'Every month' },
  { value: 'yearly', label: 'Every year' },
] as const

function BudgetForm({ budgeted, onDone, currency }: { budgeted: ReadonlySet<string>; onDone: () => void; currency: string }) {
  const [categoryId, setCategoryId] = useState<string>()
  const [limit, setLimit] = useState('')
  const [period, setPeriod] = useState<Budget['period']>('monthly')
  const [error, setError] = useState<string>()
  const value = parseAmount(limit) ?? 0

  async function submit() {
    if (!categoryId) return
    try {
      await saveBudget({ categoryId, limit: value, period })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard title="New category budget">
      <AmountField label="You can spend" value={limit} onChange={setLimit} currency={currency} />
      <CategoryPicker kind="expense" value={categoryId} onChange={setCategoryId} excludeIds={budgeted} onCard />
      <FormGroup title="Starts again">
        <Segmented label="Starts again" value={period} options={PERIODS} onChange={setPeriod} />
        {value > 0 && <FormSummary>You'll get an alert at {formatMoney(Math.round(value * 0.8), currency)} (80%) and when you go over.</FormSummary>}
      </FormGroup>
      <FormError message={error} />
      <FormActions onCancel={onDone} submitLabel="Add budget" onSubmit={submit} ready={Boolean(categoryId) && value > 0} />
    </FormCard>
  )
}
