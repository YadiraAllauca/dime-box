import { useLiveQuery } from 'dexie-react-hooks'
import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { db } from '@/db/db'
import { useCategoryMap, useTransactions } from '@/db/hooks'
import { deleteBudget, saveBudget } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { budgetProgress, inPeriod, monthPeriod, yearPeriod } from '@/domain/ledger'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import type { Budget } from '@/domain/types'
import { TransactionList } from '@/features/transactions/TransactionList'
import { categoryFill } from '@/ui/categoryColors'
import { Button, Card, IconTile, Screen, Segmented } from '@/ui/primitives'
import { AmountField, FormActions, FormCard, FormError, FormGroup, FormSummary } from '@/ui/form'
import { STATUS_LABEL } from './statusLabels'

/** `/budgets/:id`: progress, edit, and the expenses behind the budget. */
export function BudgetDetailPage() {
  const { id = '' } = useParams()
  const budget = useLiveQuery(() => db.budgets.get(id), [id], null)
  if (budget === null) return null
  if (!budget) return <Screen back title="Budget"><p className="text-muted">This budget was removed.</p></Screen>
  return <BudgetDetail key={budget.id} budget={budget} />
}

function BudgetDetail({ budget }: { budget: Budget }) {
  const navigate = useNavigate()
  const { baseCurrency } = useSettings()
  const categories = useCategoryMap()
  const txs = useTransactions()
  const category = categories.get(budget.categoryId)
  const name = category?.name ?? 'Deleted category'
  const [editing, setEditing] = useState(false)
  const [scope, setScope] = useState<'period' | 'all'>('period')
  const [now] = useState(() => Date.now())

  const p = budgetProgress(budget, txs, now)
  const status = STATUS_LABEL[p.status]
  const StatusIcon = status.icon
  const period = budget.period === 'monthly' ? monthPeriod(now) : yearPeriod(now)
  const shown = useMemo(
    () => txs.filter((t) => t.type === 'expense' && t.categoryId === budget.categoryId && (scope === 'all' || inPeriod(t, period))),
    [txs, budget.categoryId, scope, period],
  )

  return (
    <Screen back title={name}>
      <Card className="space-y-3">
        <div className="flex items-center gap-4">
          <IconTile icon={category?.icon} fill={categoryFill(category)} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{name}</p>
            <p className="text-sm text-muted">{budget.period === 'monthly' ? 'Monthly budget' : 'Yearly budget'}</p>
          </div>
          <Button variant="ghost" onClick={() => setEditing((e) => !e)}>{editing ? 'Close' : 'Edit'}</Button>
        </div>
        <p className="text-sm">
          {formatMoney(p.spent, baseCurrency)} of {formatMoney(budget.limit, baseCurrency)} {budget.period === 'monthly' ? 'this month' : 'this year'}
        </p>
        <div className="h-3 overflow-hidden rounded-full stripes" aria-hidden>
          <div
            className={clsx('h-full rounded-full', p.status === 'over' ? 'bg-loss' : p.status === 'warning' ? 'bg-accent-ink' : 'bg-gain')}
            style={{ width: `${Math.min(100, p.ratio * 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className={clsx(p.remaining < 0 && 'text-loss')}>
            {p.remaining >= 0 ? `${formatMoney(p.remaining, baseCurrency)} left` : `${formatMoney(-p.remaining, baseCurrency)} over`}
          </span>
          <span className={clsx('flex items-center gap-1', status.className)}>
            <StatusIcon className="size-4" aria-hidden /> {status.label}
          </span>
        </div>
      </Card>

      {editing && (
        <EditBudget
          budget={budget}
          currency={baseCurrency}
          onDone={() => setEditing(false)}
          onRemove={async () => {
            if (!confirm(`Remove the ${name} budget? Its expenses stay.`)) return
            await deleteBudget(budget.id)
            navigate('/budgets', { replace: true })
          }}
        />
      )}

      <fieldset className="mt-6 flex gap-2">
        <legend className="sr-only">Which expenses</legend>
        {(['period', 'all'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={scope === v}
            onClick={() => setScope(v)}
            className={clsx('rounded-full px-4 py-2 text-sm font-semibold', scope === v ? 'bg-ink text-white' : 'bg-surface')}
          >
            {v === 'all' ? 'All time' : budget.period === 'monthly' ? 'This month' : 'This year'}
          </button>
        ))}
      </fieldset>
      <TransactionList txs={shown} empty={`No ${category?.name ?? ''} expenses ${scope === 'all' ? 'yet' : 'in this period'}.`} />
    </Screen>
  )
}

const PERIODS = [
  { value: 'monthly', label: 'Every month' },
  { value: 'yearly', label: 'Every year' },
] as const

function EditBudget(props: { budget: Budget; currency: string; onDone: () => void; onRemove: () => void }) {
  const { budget } = props
  const [limit, setLimit] = useState(amountInput(budget.limit))
  const [period, setPeriod] = useState<Budget['period']>(budget.period)
  const [error, setError] = useState<string>()
  const value = parseAmount(limit) ?? 0

  async function submit() {
    try {
      await saveBudget({ categoryId: budget.categoryId, limit: value, period })
      props.onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard className="mt-4">
      <AmountField label="You can spend" value={limit} onChange={setLimit} currency={props.currency} />
      <FormGroup title="Starts again">
        <Segmented label="Starts again" value={period} options={PERIODS} onChange={setPeriod} />
        {value > 0 && <FormSummary>You'll get an alert at {formatMoney(Math.round(value * 0.8), props.currency)} (80%) and when you go over.</FormSummary>}
      </FormGroup>
      <FormError message={error} />
      <FormActions onCancel={props.onRemove} cancelLabel="Remove" submitLabel="Save" onSubmit={submit} ready={value > 0} />
    </FormCard>
  )
}
