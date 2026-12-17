import { formatMoney } from '@/domain/money'

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

export interface LineMonth {
  key: string
  label: string
  /** Days of this month that are on the chart; sets how wide its column is. */
  days: number
  /** Balance at the end of the month (or today, for the current one). */
  value: number
}

/**
 * Balance over time as a filled line, one point per day. The dashed line marks today's balance,
 * so every earlier day reads as above or below it. Each month is a column that can be tapped.
 */
export function BalanceLine({ points, months, currency, onSelect }: { points: number[]; months: LineMonth[]; currency: string; onSelect: (index: number) => void }) {
  const min = Math.min(...points)
  const max = Math.max(...points)
  const pad = (max - min) * 0.15 || Math.max(Math.abs(max) * 0.1, 100)
  const lo = min - pad
  const hi = max + pad
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * 100 : 100)
  const y = (v: number) => (1 - (v - lo) / (hi - lo)) * 100
  const line = points.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' L')
  const last = y(points.at(-1) ?? 0)

  return (
    <figure className="mt-5">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <div className="relative h-40">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
              <defs>
                <linearGradient id="balance-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--color-gain-soft)" stopOpacity="0.8" />
                  <stop offset="1" stopColor="var(--color-gain-soft)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={`M0,100 L${line} L100,100 Z`} fill="url(#balance-fill)" />
              <path d={`M${line}`} fill="none" stroke="var(--color-gain)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="absolute inset-x-0 border-t border-dashed border-gain/60" style={{ top: `${last}%` }} aria-hidden />
            <span className="absolute right-0 size-3 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-gain bg-surface" style={{ top: `${last}%` }} aria-hidden />
            <div className="absolute inset-0 flex">
              {months.map((m, i) => (
                <button key={m.key} type="button" style={{ flexGrow: m.days }} className="basis-0 rounded-lg active:bg-ink/5" aria-label={`${m.label}: ${formatMoney(m.value, currency)}`} onClick={() => onSelect(i)} />
              ))}
            </div>
          </div>
          <div className="mt-2 flex text-[11px] text-muted" aria-hidden>
            {months.map((m) => (
              <span key={m.key} style={{ flexGrow: m.days }} className="basis-0 overflow-hidden text-center">
                {m.label}
              </span>
            ))}
          </div>
        </div>
        <div className="flex h-40 flex-col justify-between text-right text-[11px] text-muted tabular-nums" aria-hidden>
          {[hi, (hi + lo) / 2, lo].map((t, i) => (
            <span key={i}>{compact.format(Math.round(t) / 100)}</span>
          ))}
        </div>
      </div>
    </figure>
  )
}
