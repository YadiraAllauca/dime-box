import { useLiveQuery } from 'dexie-react-hooks'
import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { db } from '@/db/db'
import { useCategoryMap, useTransactions } from '@/db/hooks'
import { deleteBudget, saveBudget } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { budgetProgress, inPeriod, monthPeriod, yearPeriod } from '@/domain/ledger'
import { formatMoney, parseAmount } from '@/domain/money'
import type { Budget } from '@/domain/types'
import { TransactionList } from '@/features/transactions/TransactionList'
import { categoryFill } from '@/ui/categoryColors'
import { Button, Card, Field, IconTile, inputClass, Screen } from '@/ui/primitives'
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

function EditBudget(props: { budget: Budget; currency: string; onDone: () => void; onRemove: () => void }) {
  const { budget } = props
  const [limit, setLimit] = useState((budget.limit / 100).toFixed(2))
  const [period, setPeriod] = useState<Budget['period']>(budget.period)
  const [error, setError] = useState<string>()

  async function submit() {
    const value = parseAmount(limit)
    if (!value || value <= 0) return setError('Enter a limit above zero.')
    await saveBudget({ categoryId: budget.categoryId, limit: value, period })
    props.onDone()
  }

  return (
    <Card className="mt-4 space-y-4">
      <Field label={`Limit (${props.currency})`}>
        <input className={inputClass} inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} />
      </Field>
      <Field label="Period">
        <select className={inputClass} value={period} onChange={(e) => setPeriod(e.target.value as Budget['period'])}>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </select>
      </Field>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={props.onRemove}>Remove</Button>
        <Button variant="gain" onClick={submit}>Save</Button>
      </div>
    </Card>
  )
}
