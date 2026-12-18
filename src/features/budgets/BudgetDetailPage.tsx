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
import { Card, IconButton, IconTile, Screen, Segmented } from '@/ui/primitives'
import { AmountField, FormActions, FormCard, FormError, FormGroup, FormSummary } from '@/ui/form'
import { Pencil, X } from 'lucide-react'
import { BudgetMeter } from './BudgetMeter'
import { budgetPercent, STATUS_LABEL } from './statusLabels'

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
  const period = budget.period === 'monthly' ? monthPeriod(now) : yearPeriod(now)
  const shown = useMemo(
    () => txs.filter((t) => t.type === 'expense' && t.categoryId === budget.categoryId && (scope === 'all' || inPeriod(t, period))),
    [txs, budget.categoryId, scope, period],
  )

  return (
    <Screen
      back
      title={name}
      action={
        <IconButton label={editing ? 'Close' : 'Edit budget'} onClick={() => setEditing((e) => !e)}>
          {editing ? <X className="size-5" /> : <Pencil className="size-5" />}
        </IconButton>
      }
    >
      <Card className="p-[18px]">
        <div className="mb-3 flex items-center gap-3">
          <IconTile icon={category?.icon} fill={categoryFill(category)} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg leading-6 font-bold">{budget.period === 'monthly' ? 'This month' : 'This year'}</p>
            {p.status !== 'ok' && <p className={clsx('truncate text-sm font-semibold', status.className)}>{status.label}</p>}
          </div>
          <p className="shrink-0 text-lg font-bold tabular-nums">{budgetPercent(p.spent, budget.limit)}%</p>
        </div>
        <BudgetMeter spent={p.spent} limit={budget.limit} status={p.status} currency={baseCurrency} />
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
