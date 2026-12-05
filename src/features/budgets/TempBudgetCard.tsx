import { clsx } from 'clsx'
import { CalendarRange, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { formatMoney } from '@/domain/money'
import { formatRange, isFinished, isUpcoming, type TempBudgetProgress } from '@/domain/tempBudgets'
import { STATUS_LABEL } from './statusLabels'

/** A temporary budget in the Budgets list. Finished ones are muted and show the final result. */
export function TempBudgetCard({ progress: p, currency, now }: { progress: TempBudgetProgress; currency: string; now: number }) {
  const finished = isFinished(p.budget, now)
  const status = STATUS_LABEL[p.status]
  const StatusIcon = status.icon
  const when = finished ? 'Ended' : isUpcoming(p.budget, now) ? 'Starts' : 'Running'
  return (
    <Link
      to={`/budgets/temp/${p.budget.id}`}
      className={clsx('block rounded-card bg-surface p-4', finished && 'opacity-75', !finished && p.status === 'over' && 'ring-2 ring-loss/40')}
    >
      <div className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-tile bg-accent-soft text-ink">
          <CalendarRange className="size-6" aria-hidden strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{p.budget.name}</p>
          <p className="text-sm text-muted">
            {when} · {formatRange(p.budget)}
          </p>
        </div>
        <ChevronRight className="size-5 text-muted" aria-hidden />
      </div>
      <p className="mt-3 text-sm text-muted">
        {formatMoney(p.spent, currency)} of {formatMoney(p.budget.limit, currency)}
      </p>
      <div className="mt-2 h-3 overflow-hidden rounded-full stripes" aria-hidden>
        <div
          className={clsx('h-full rounded-full', p.status === 'over' ? 'bg-loss' : p.status === 'warning' ? 'bg-accent-ink' : 'bg-gain')}
          style={{ width: `${Math.min(100, p.ratio * 100)}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-sm font-semibold">
        <span className={clsx(p.remaining < 0 && 'text-loss')}>
          {p.remaining >= 0 ? `${formatMoney(p.remaining, currency)} ${finished ? 'under' : 'left'}` : `${formatMoney(-p.remaining, currency)} over`}
        </span>
        {finished ? (
          <span className="text-muted">Finished</span>
        ) : (
          <span className={clsx('flex items-center gap-1', status.className)}>
            <StatusIcon className="size-4" aria-hidden /> {status.label}
          </span>
        )}
      </div>
    </Link>
  )
}
