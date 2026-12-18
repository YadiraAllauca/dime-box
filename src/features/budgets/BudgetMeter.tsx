import { clsx } from 'clsx'
import { formatMoney } from '@/domain/money'
import type { BudgetProgress } from '@/domain/ledger'
import { budgetPercent, STATUS_LABEL } from './statusLabels'

const BAR: Record<BudgetProgress['status'], string> = { ok: 'bg-gain', warning: 'bg-accent-ink', over: 'bg-loss' }

/**
 * How a budget is going: the bar, and under it what has been spent out of the limit on the
 * left and what is left (or how far over it went) on the right, with the status icon.
 * The card above it carries the name and the percent.
 */
export function BudgetMeter({
  spent,
  limit,
  status,
  currency,
  leftWord = 'left',
  track = 'stripes',
  quiet = false,
}: {
  spent: number
  limit: number
  status: BudgetProgress['status']
  currency: string
  /** Word after the remaining amount; a finished budget says "under". */
  leftWord?: string
  /** Classes of the empty part of the bar. */
  track?: string
  /** No status icon or color on the remaining amount (a finished budget). */
  quiet?: boolean
}) {
  const remaining = limit - spent
  const StatusIcon = STATUS_LABEL[status].icon
  return (
    <>
      <div className={clsx('h-3 overflow-hidden rounded-full', track)} aria-hidden>
        <div className={clsx('h-full rounded-full', BAR[status])} style={{ width: `${Math.min(100, budgetPercent(spent, limit))}%` }} />
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-3 text-[15px]">
        <p className="truncate text-muted tabular-nums">
          <span className={clsx('font-bold', status === 'over' ? 'text-loss' : 'text-ink')}>{formatMoney(spent, currency)}</span> / {formatMoney(limit, currency)}
        </p>
        <p className={clsx('flex shrink-0 items-center gap-1.5 font-bold tabular-nums', quiet ? 'text-muted' : STATUS_LABEL[status].className)}>
          {!quiet && <StatusIcon className="size-4" aria-hidden />}
          {remaining >= 0 ? `${formatMoney(remaining, currency)} ${leftWord}` : `${formatMoney(-remaining, currency)} over`}
        </p>
      </div>
    </>
  )
}
