import { clsx } from 'clsx'
import { addMonths, addYears, format } from 'date-fns'
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useCategoryMap, useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { incomeUse, monthlySeries, monthPeriod, spentByCategory, totals, yearPeriod } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { categoryFill } from '@/ui/categoryColors'
import { IconButton, IconTile, Screen } from '@/ui/primitives'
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
  const use = incomeUse(sum)
  const top = flow === 'expense' ? byCategory[0] : undefined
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

      {/* The period in one card: the result first, then income and expenses, which also switch the chart below. */}
      <section className="mt-5 rounded-card bg-surface p-4" aria-label="Summary">
        <p className="text-sm text-muted">{scope === 'month' ? format(cursor, 'MMMM yyyy') : format(cursor, 'yyyy')}</p>
        <p className={clsx('text-[32px] leading-tight font-bold tabular-nums', sum.net < 0 && 'text-loss')}>{formatMoney(sum.net, currency, { sign: true })}</p>
        <p className="text-sm text-muted">
          {sum.net < 0
            ? `You spent ${formatMoney(-sum.net, currency)} more than you earned.`
            : sum.net > 0
              ? `You kept ${formatMoney(sum.net, currency)} of what you earned.`
              : sum.income === 0
                ? 'Nothing recorded yet.'
                : 'You spent exactly what you earned.'}
        </p>
        {use && (
          <div className="mt-4">
            {/* One ratio, so a two-part bar: spent, then what was kept. The text under it carries the numbers. */}
            <div className="flex h-3 gap-0.5" aria-hidden>
              <span className={clsx('rounded-full', use.spent > 100 ? 'bg-loss' : 'bg-accent', use.spent > 0 && 'min-w-3')} style={{ width: `${Math.min(use.spent, 100)}%` }} />
              {use.kept > 0 && <span className="min-w-3 flex-1 rounded-full bg-gain-soft" />}
            </div>
            <p className="mt-1.5 flex justify-between gap-3 text-xs text-muted">
              <span>
                <b className={clsx('font-semibold', use.spent > 100 ? 'text-loss' : 'text-ink')}>{use.spent}%</b> of income spent
              </span>
              <span>
                <b className="font-semibold text-ink">{use.kept}%</b> kept
              </span>
            </p>
          </div>
        )}
        <fieldset className="mt-4 grid grid-cols-2 gap-1 rounded-tile bg-chip p-1">
          <legend className="sr-only">Show in chart</legend>
          <FlowTile label="Income" value={formatMoney(sum.income, currency)} active={flow === 'income'} tone="gain" onClick={() => setFlow('income')} Icon={ArrowDownLeft} />
          <FlowTile label="Expenses" value={formatMoney(sum.expense, currency)} active={flow === 'expense'} tone="accent" onClick={() => setFlow('expense')} Icon={ArrowUpRight} />
        </fieldset>
      </section>

      <div className="mt-3 rounded-card bg-surface p-4">
        <p className="text-sm text-muted">{flow === 'expense' ? 'Expenses' : 'Income'} per month, {format(cursor, 'yyyy')}</p>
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
      {byCategory.length === 0 ? (
        <p className="mt-3 rounded-card bg-surface p-5 text-sm text-muted">No {flow} recorded in {scope === 'month' ? format(cursor, 'MMMM') : format(cursor, 'yyyy')}.</p>
      ) : (
        <>
        {top && (
          <p className="mt-1 text-sm text-muted">
            Most went to <b className="font-semibold text-ink">{categories.get(top[0])?.name ?? 'Unknown'}</b>: {flowTotal ? Math.round((top[1] / flowTotal) * 100) : 0}% of the spending
            {sum.income > 0 && `, ${Math.round((top[1] * 100) / sum.income)}% of the income`}.
          </p>
        )}
        <ul className="mt-3 rounded-card bg-surface px-4">
          {byCategory.map(([id, value]) => {
            const c = categories.get(id)
            const share = flowTotal ? Math.round((value / flowTotal) * 100) : 0
            return (
              <li key={id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                <IconTile icon={c?.icon} fill={categoryFill(c)} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">{c?.name ?? 'Unknown'}</span>
                    <span className="font-bold tabular-nums">{formatMoney(value, currency)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-chip">
                      <div
                        className={clsx('h-full rounded-full', flow === 'income' ? 'bg-gain' : 'bg-accent-ink')}
                        style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }}
                      />
                    </div>
                    <span className="w-9 text-right text-xs text-muted tabular-nums">{share < 1 && value > 0 ? '<1%' : `${share}%`}</span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        </>
      )}
    </Screen>
  )
}

function FlowTile({
  label,
  value,
  active,
  tone,
  onClick,
  Icon,
}: {
  label: string
  value: string
  active: boolean
  tone: 'gain' | 'accent'
  onClick: () => void
  Icon: LucideIcon
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={clsx(
        'flex items-center gap-2.5 rounded-[14px] px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ink',
        active ? (tone === 'gain' ? 'bg-gain-soft' : 'bg-accent-soft') : 'text-muted',
      )}
    >
      <span className={clsx('grid size-8 shrink-0 place-items-center rounded-full', active ? 'bg-surface text-ink' : 'bg-surface/70')}>
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-xs">{label}</span>
        <span className={clsx('block truncate text-[15px] font-bold tabular-nums', active && 'text-ink')}>{value}</span>
      </span>
    </button>
  )
}
