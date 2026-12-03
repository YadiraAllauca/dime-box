import { addMonths, addYears, format } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useCategoryMap, useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { monthlySeries, monthPeriod, spentByCategory, totals, yearPeriod } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { categoryFill } from '@/ui/categoryColors'
import { IconButton, IconTile, Screen, Segmented } from '@/ui/primitives'
import { MonthBars } from './MonthBars'

type Scope = 'month' | 'year'
type Flow = 'expense' | 'income'

export function ReportsPage() {
  const { baseCurrency: currency } = useSettings()
  const [scope, setScope] = useState<Scope>('month')
  const [flow, setFlow] = useState<Flow>('expense')
  const [cursor, setCursor] = useState(() => new Date())
  const categories = useCategoryMap()

  const year = useMemo(() => yearPeriod(cursor), [cursor])
  const yearTxs = useTransactions(year)
  const period = useMemo(() => (scope === 'month' ? monthPeriod(cursor) : year), [scope, cursor, year])

  const series = useMemo(() => monthlySeries(yearTxs, cursor), [yearTxs, cursor])
  const sum = totals(yearTxs, period)
  const byCategory = useMemo(
    () => [...spentByCategory(yearTxs, period, flow).entries()].sort((a, b) => b[1] - a[1]),
    [yearTxs, period, flow],
  )
  const flowTotal = flow === 'expense' ? sum.expense : sum.income
  const max = byCategory[0]?.[1] ?? 0
  const step = (dir: 1 | -1) => setCursor((d) => (scope === 'month' ? addMonths(d, dir) : addYears(d, dir)))

  return (
    <Screen title="Reports">
      <div className="flex items-center gap-2">
        <div className="flex rounded-full bg-surface p-1">
          {(['month', 'year'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={scope === s}
              onClick={() => setScope(s)}
              className={scope === s ? 'rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white' : 'px-4 py-2 text-sm font-semibold text-muted'}
            >
              {s === 'month' ? 'Monthly' : 'Yearly'}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <IconButton label="Previous period" onClick={() => step(-1)}><ChevronLeft className="size-5" /></IconButton>
        <IconButton label="Next period" onClick={() => step(1)}><ChevronRight className="size-5" /></IconButton>
      </div>

      <p className="mt-6 text-[15px] text-muted">{scope === 'month' ? format(cursor, 'MMMM yyyy') : format(cursor, 'yyyy')}</p>
      <div className="mt-1 grid grid-cols-3 gap-2">
        <Stat label="Income" value={formatMoney(sum.income, currency)} />
        <Stat label="Expenses" value={formatMoney(sum.expense, currency)} />
        <Stat label="Net" value={formatMoney(sum.net, currency, { sign: true })} tone={sum.net < 0 ? 'loss' : 'ink'} />
      </div>

      <div className="mt-6 rounded-card bg-surface p-4">
        <Segmented
          label="Flow"
          value={flow}
          onChange={setFlow}
          options={[
            { value: 'income', label: 'Income', tone: 'gain' },
            { value: 'expense', label: 'Expense' },
          ]}
        />
        <MonthBars
          series={series}
          flow={flow}
          currency={currency}
          selected={cursor.getMonth()}
          onSelect={(m) => {
            setCursor(new Date(cursor.getFullYear(), m, 1))
            setScope('month')
          }}
        />
      </div>

      <h2 className="mt-8 text-xl font-semibold">{flow === 'expense' ? 'Spending' : 'Income'} by category</h2>
      <div className="mt-3 space-y-2">
        {byCategory.length === 0 && <p className="text-sm text-muted">No {flow} recorded in this period.</p>}
        {byCategory.map(([id, value]) => {
          const c = categories.get(id)
          return (
            <div key={id} className="flex items-center gap-3 rounded-tile bg-surface p-3">
              <IconTile icon={c?.icon} fill={categoryFill(c)} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2 text-[15px]">
                  <span className="truncate font-medium">{c?.name ?? 'Unknown'}</span>
                  <span className="font-bold tabular-nums">{formatMoney(value, currency)}</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full stripes">
                    <div className="h-full rounded-full" style={{ width: `${max ? (value / max) * 100 : 0}%`, backgroundColor: flow === 'income' ? 'var(--color-gain)' : 'var(--color-accent-ink)' }} />
                  </div>
                  <span className="w-10 text-right text-xs text-muted tabular-nums">
                    {flowTotal ? Math.round((value / flowTotal) * 100) : 0}%
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </Screen>
  )
}

function Stat({ label, value, tone = 'ink' }: { label: string; value: string; tone?: 'ink' | 'loss' }) {
  return (
    <div className="rounded-tile bg-surface p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 truncate text-[15px] font-bold tabular-nums ${tone === 'loss' ? 'text-loss' : 'text-ink'}`}>{value}</p>
    </div>
  )
}
