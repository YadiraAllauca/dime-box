import { clsx } from 'clsx'
import { formatMoney } from '@/domain/money'
import type { MonthBucket } from '@/domain/ledger'

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/**
 * Twelve-month bar chart: the selected month is lilac-striped with its value
 * labelled in ink above it; other months are striped. Tapping a bar opens that
 * month. A visually hidden table carries the same numbers for screen readers.
 */
export function MonthBars({
  series,
  flow,
  currency,
  selected,
  onSelect,
}: {
  series: MonthBucket[]
  flow: 'income' | 'expense'
  currency: string
  selected: number
  onSelect: (monthIndex: number) => void
}) {
  const values = series.map((b) => b[flow])
  const max = Math.max(...values, 1)
  const ticks = [max, max / 2, 0]

  return (
    <figure className="mt-4">
      <div className="flex gap-2">
        <div className="flex h-52 flex-col justify-between pb-6 text-right text-xs text-muted tabular-nums" aria-hidden>
          {ticks.map((t) => (
            <span key={t}>{compact.format(t / 100)}</span>
          ))}
        </div>
        <div className="relative flex h-52 flex-1 items-end gap-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between" aria-hidden>
            {ticks.map((t) => (
              <span key={t} className="border-t border-dashed border-line" />
            ))}
          </div>
          {series.map((b, i) => {
            const v = values[i]!
            const isSel = i === selected
            return (
              <button
                key={b.key}
                type="button"
                onClick={() => onSelect(i)}
                aria-label={`${b.label}: ${formatMoney(v, currency)}`}
                aria-pressed={isSel}
                className="relative flex h-full flex-1 flex-col items-center justify-end"
              >
                <span className="flex w-full flex-1 items-end">
                  <span
                    className={clsx('relative w-full rounded-full', isSel ? (flow === 'income' ? 'stripes-gain' : 'stripes-accent') : 'stripes')}
                    style={{ height: `${v > 0 ? Math.max(4, (v / max) * 100) : 0}%` }}
                  >
                    {isSel && v > 0 && (
                      <span className={clsx('absolute bottom-full z-10 mb-1 rounded-md', i < 2 ? 'left-0' : i > 9 ? 'right-0' : 'left-1/2 -translate-x-1/2', 'rounded-full px-2', flow === 'income' ? 'bg-gain-soft' : 'bg-accent', 'px-2 py-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums')}>
                        {formatMoney(v, currency)}
                      </span>
                    )}
                  </span>
                </span>
                <span className={clsx('mt-2 h-4 text-[11px]', isSel ? 'font-bold' : 'text-muted')}>{b.label.slice(0, 1)}</span>
              </button>
            )
          })}
        </div>
      </div>
      <table className="sr-only">
        <caption>{flow === 'expense' ? 'Expenses' : 'Income'} per month</caption>
        <tbody>
          {series.map((b) => (
            <tr key={b.key}>
              <th scope="row">{b.label}</th>
              <td>{formatMoney(b[flow], currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
