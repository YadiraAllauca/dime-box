import { clsx } from 'clsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { Lock } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { db } from '@/db/db'
import { deleteTempBudget } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { formatMoney } from '@/domain/money'
import { formatRange, isFinished, isUpcoming, tempBudgetProgress } from '@/domain/tempBudgets'
import type { TempBudget } from '@/domain/types'
import { TransactionList } from '@/features/transactions/TransactionList'
import { Button, Card, Screen } from '@/ui/primitives'
import { STATUS_LABEL } from './statusLabels'
import { TempBudgetForm } from './TempBudgetForm'

/** `/budgets/temp/:id`: progress and linked expenses. Editable while running or upcoming, read-only once finished. */
export function TempBudgetDetailPage() {
  const { id = '' } = useParams()
  const budget = useLiveQuery(() => db.tempBudgets.get(id), [id], null)
  if (budget === null) return null
  if (!budget) return <Screen back title="Budget"><p className="text-muted">This budget was removed.</p></Screen>
  return <TempBudgetDetail key={budget.id} budget={budget} />
}

function TempBudgetDetail({ budget }: { budget: TempBudget }) {
  const navigate = useNavigate()
  const { baseCurrency } = useSettings()
  const txs = useLiveQuery(
    () => db.transactions.where('tempBudgetId').equals(budget.id).toArray().then((t) => t.sort((a, b) => b.date - a.date)),
    [budget.id],
  )
  const [editing, setEditing] = useState(false)
  const [now] = useState(() => Date.now())

  const finished = isFinished(budget, now)
  const p = tempBudgetProgress(budget, txs ?? [])
  const status = STATUS_LABEL[p.status]
  const StatusIcon = status.icon

  async function remove() {
    if (!confirm(`Remove the ${budget.name} budget? Its expenses stay.`)) return
    await deleteTempBudget(budget.id)
    navigate('/budgets', { replace: true })
  }

  return (
    <Screen back title={budget.name}>
      <Card className="space-y-3">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{budget.name}</p>
            <p className="text-sm text-muted">
              {finished ? 'Ended' : isUpcoming(budget, now) ? 'Starts' : 'Running'} · {formatRange(budget)}
            </p>
          </div>
          {finished ? (
            <span className="flex items-center gap-1 rounded-full bg-chip px-3 py-1.5 text-sm font-semibold text-muted">
              <Lock className="size-4" aria-hidden /> Read-only
            </span>
          ) : (
            <Button variant="ghost" onClick={() => setEditing((e) => !e)}>{editing ? 'Close' : 'Edit'}</Button>
          )}
        </div>
        <p className="text-sm">
          {formatMoney(p.spent, baseCurrency)} of {formatMoney(budget.limit, baseCurrency)}
        </p>
        <div className="h-3 overflow-hidden rounded-full stripes" aria-hidden>
          <div
            className={clsx('h-full rounded-full', p.status === 'over' ? 'bg-loss' : p.status === 'warning' ? 'bg-accent-ink' : 'bg-gain')}
            style={{ width: `${Math.min(100, p.ratio * 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-sm font-semibold">
          <span className={clsx(p.remaining < 0 && 'text-loss')}>
            {p.remaining >= 0 ? `${formatMoney(p.remaining, baseCurrency)} ${finished ? 'under' : 'left'}` : `${formatMoney(-p.remaining, baseCurrency)} over`}
          </span>
          <span className={clsx('flex items-center gap-1', status.className)}>
            <StatusIcon className="size-4" aria-hidden /> {status.label}
          </span>
        </div>
        {finished && (
          <p className="text-sm text-muted">This budget has ended. It stays here as a record; no more expenses can go in it.</p>
        )}
      </Card>

      {editing && !finished && (
        <div className="mt-4">
          <TempBudgetForm budget={budget} currency={baseCurrency} onDone={() => setEditing(false)} onRemove={remove} />
        </div>
      )}
      {finished && (
        <Button variant="danger" className="mt-4 w-full" onClick={remove}>
          Remove budget
        </Button>
      )}

      <h2 className="mt-6 mb-3 text-lg font-semibold">Expenses</h2>
      <TransactionList
        txs={txs ?? []}
        empty={finished ? 'No expenses were added to this budget.' : 'No expenses yet. Pick this budget when you add an expense.'}
      />
    </Screen>
  )
}
