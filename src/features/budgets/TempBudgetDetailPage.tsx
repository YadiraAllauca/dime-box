import { clsx } from 'clsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarRange, Lock, Pencil, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { db } from '@/db/db'
import { deleteTempBudget } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { formatRange, isFinished, isUpcoming, tempBudgetProgress } from '@/domain/tempBudgets'
import type { TempBudget } from '@/domain/types'
import { TransactionList } from '@/features/transactions/TransactionList'
import { Button, Card, IconButton, Screen } from '@/ui/primitives'
import { BudgetMeter } from './BudgetMeter'
import { budgetPercent, STATUS_LABEL } from './statusLabels'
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

  async function remove() {
    if (!confirm(`Remove the ${budget.name} budget? Its expenses stay.`)) return
    await deleteTempBudget(budget.id)
    navigate('/budgets', { replace: true })
  }

  return (
    <Screen
      back
      title={budget.name}
      action={
        finished ? (
          <span className="flex items-center gap-1 rounded-full bg-surface px-3 py-2 text-sm font-semibold text-muted">
            <Lock className="size-4" aria-hidden /> Read-only
          </span>
        ) : (
          <IconButton label={editing ? 'Close' : 'Edit budget'} onClick={() => setEditing((e) => !e)}>
            {editing ? <X className="size-5" /> : <Pencil className="size-5" />}
          </IconButton>
        )
      }
    >
      <Card className="p-[18px]">
        <div className="mb-3 flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-tile bg-accent-soft text-ink">
            <CalendarRange className="size-6" aria-hidden strokeWidth={2.25} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg leading-6 font-bold">{formatRange(budget)}</p>
            <p className="truncate text-sm text-muted">
              {!finished && p.status !== 'ok' ? <span className={clsx('font-semibold', status.className)}>{status.label}</span> : finished ? 'Ended' : isUpcoming(budget, now) ? 'Starts' : 'Running'}
            </p>
          </div>
          <p className="shrink-0 text-lg font-bold tabular-nums">{budgetPercent(p.spent, budget.limit)}%</p>
        </div>
        <BudgetMeter spent={p.spent} limit={budget.limit} status={p.status} currency={baseCurrency} leftWord={finished ? 'under' : 'left'} quiet={finished} />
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
