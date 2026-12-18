import { clsx } from 'clsx'
import { CalendarRange } from 'lucide-react'
import { Link } from 'react-router'
import { formatRange, isFinished, isUpcoming, type TempBudgetProgress } from '@/domain/tempBudgets'
import { BudgetMeter } from './BudgetMeter'
import { budgetPercent, STATUS_LABEL } from './statusLabels'

/** A temporary budget in the Budgets list. Finished ones are muted and show the final result. */
export function TempBudgetCard({ progress: p, currency, now }: { progress: TempBudgetProgress; currency: string; now: number }) {
  const finished = isFinished(p.budget, now)
  const status = STATUS_LABEL[p.status]
  const flagged = !finished && p.status !== 'ok'
  const when = finished ? 'Ended' : isUpcoming(p.budget, now) ? 'Starts' : 'Running'
  return (
    <Link
      to={`/budgets/temp/${p.budget.id}`}
      className={clsx('block rounded-card bg-surface p-[18px]', finished && 'opacity-75', !finished && p.status === 'over' && 'ring-2 ring-loss/40')}
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-tile bg-accent-soft text-ink">
          <CalendarRange className="size-6" aria-hidden strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg leading-6 font-bold">{p.budget.name}</p>
          <p className="truncate text-sm text-muted">
            {flagged ? <span className={clsx('font-semibold', status.className)}>{status.label}</span> : when} · {formatRange(p.budget)}
          </p>
        </div>
        <p className="shrink-0 text-lg font-bold tabular-nums">{budgetPercent(p.spent, p.budget.limit)}%</p>
      </div>
      <BudgetMeter spent={p.spent} limit={p.budget.limit} status={p.status} currency={currency} leftWord={finished ? 'under' : 'left'} quiet={finished} />
    </Link>
  )
}
