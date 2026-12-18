import { clsx } from 'clsx'
import { startOfMonth, subMonths } from 'date-fns'
import { Minus, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTransactions } from '@/db/hooks'
import { categoryHistory } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'

const MONTHS = 6
/** One tap on − or + moves the limit by this much: 10.00. */
const STEP = 1_000

/**
 * What the category took in the last six months, with the limit being typed drawn across the
 * bars, so the number is picked against real spending instead of guessed. Months above the
 * limit are dark. A bar sets the limit to what that month cost; − and + nudge it.
 */
export function LimitHistory({ categoryId, limit, onLimit, currency }: { categoryId: string; limit: number; onLimit: (minor: number) => void; currency: string }) {
  const [now] = useState(() => Date.now())
  const period = useMemo(() => ({ start: startOfMonth(subMonths(now, MONTHS - 1)).getTime(), end: now }), [now])
  const txs = useTransactions(period)
  const months = useMemo(() => categoryHistory(txs, categoryId, MONTHS, now), [txs, categoryId, now])
  // The current month isn't over yet, so it doesn't count as a month that went above the limit.
  const past = months.slice(0, -1)
  const over = past.filter((m) => m.spent > limit).length
  const top = Math.max(limit, ...months.map((m) => m.spent)) * 1.15 || 1

  if (months.every((m) => m.spent === 0)) return <p className="text-sm text-muted">No spending in this category in the last {MONTHS} months.</p>

  return (
    <div>
      <div className="flex items-center gap-3">
        <button type="button" aria-label={`Lower by ${formatMoney(STEP, currency)}`} disabled={limit <= 0} onClick={() => onLimit(Math.max(0, limit - STEP))} className="grid size-10 shrink-0 place-items-center rounded-full bg-surface disabled:opacity-40">
          <Minus className="size-[18px]" aria-hidden />
        </button>
        <p className="flex-1 text-center text-sm font-semibold" aria-live="polite">
          {limit > 0 ? (
            <>
              <span className={clsx('text-base tabular-nums', over > 0 && 'text-accent-ink')}>{over}</span> of {past.length} months over
            </>
          ) : (
            <span className="font-normal text-muted">Tap a month to start from it</span>
          )}
        </p>
        <button type="button" aria-label={`Raise by ${formatMoney(STEP, currency)}`} onClick={() => onLimit(limit + STEP)} className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-white">
          <Plus className="size-[18px]" aria-hidden />
        </button>
      </div>

      <div className="relative mt-8 flex h-36 items-end gap-2">
        {limit > 0 && (
          <span className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-ink" style={{ bottom: `calc(1.5rem + (100% - 1.5rem) * ${limit / top})` }} aria-hidden>
            <span className="absolute bottom-1 left-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">{formatMoney(limit, currency)}</span>
          </span>
        )}
        {months.map((m, i) => {
          const current = i === months.length - 1
          return (
            <button
              key={m.key}
              type="button"
              disabled={m.spent === 0}
              onClick={() => onLimit(m.spent)}
              aria-label={`${m.label}: ${formatMoney(m.spent, currency)}. Use as the limit`}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            >
              <span className="flex w-full flex-1 items-end">
                <span
                  className={clsx('w-full rounded-xl', limit > 0 && m.spent > limit ? 'bg-accent-ink' : current ? 'stripes-accent' : 'bg-accent')}
                  style={{ height: `${m.spent > 0 ? Math.max(4, (m.spent / top) * 100) : 0}%` }}
                />
              </span>
              <span className={clsx('mt-2 h-4 text-[11px]', current ? 'font-bold' : 'text-muted')}>{m.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
