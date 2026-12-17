import { clsx } from 'clsx'
import { addYears, format } from 'date-fns'
import { ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { monthlySeries, yearPeriod } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { MonthBars } from './MonthBars'
import { FlowPill, heroClass, rowClass, Stepper, type Flow } from './parts'

/** Income or expenses month by month for one year. A bar picks a month; a row opens its categories. */
export function MonthsTab({
  flow,
  onFlow,
  cursor,
  onCursor,
  onOpenMonth,
}: {
  flow: Flow
  onFlow: (f: Flow) => void
  cursor: Date
  onCursor: (d: Date) => void
  onOpenMonth: (month: Date) => void
}) {
  const { baseCurrency: currency } = useSettings()
  const year = useMemo(() => yearPeriod(cursor), [cursor])
  const txs = useTransactions(year)
  const series = useMemo(() => monthlySeries(txs, cursor), [txs, cursor])
  const selected = cursor.getMonth()
  const monthDate = (m: number) => new Date(cursor.getFullYear(), m, 1)
  // Months that haven't started yet have nothing to open.
  const [now] = useState(() => Date.now())
  const rows = series.filter((b) => b.start <= now).reverse()

  return (
    <>
      <section className="mt-3 rounded-card bg-surface p-5" aria-label={flow === 'expense' ? 'Expenses per month' : 'Income per month'}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={heroClass}>{formatMoney(series[selected]![flow], currency)}</p>
            <p className="text-sm text-muted">{format(cursor, 'MMMM yyyy')}</p>
          </div>
          <FlowPill flow={flow} onChange={onFlow} />
        </div>
        <MonthBars series={series} flow={flow} currency={currency} selected={selected} onSelect={(m) => (m === selected ? onOpenMonth(monthDate(m)) : onCursor(monthDate(m)))} />
      </section>

      <section className="mt-3 rounded-card bg-surface px-5 pt-4 pb-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold">Month</h2>
          <Stepper label={format(cursor, 'yyyy')} onStep={(dir) => onCursor(addYears(cursor, dir))} />
        </div>
        {rows.length === 0 && <p className="py-4 text-sm text-muted">Nothing yet.</p>}
        {rows.map((b) => {
          const m = new Date(b.start).getMonth()
          return (
            <button key={b.key} type="button" className={rowClass} onClick={() => onOpenMonth(monthDate(m))}>
              <span className={clsx('min-w-0 flex-1 truncate', m === selected ? 'font-bold' : 'font-medium')}>{format(b.start, 'MMMM yyyy')}</span>
              <span className="font-bold tabular-nums">{formatMoney(b[flow], currency)}</span>
              <ChevronRight className="size-[18px] shrink-0 text-muted" aria-hidden />
            </button>
          )
        })}
      </section>
    </>
  )
}
