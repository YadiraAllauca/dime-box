import { addMonths, addYears, format } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { useCategoryMap, useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { donutSlices } from '@/domain/donut'
import { inPeriod, monthPeriod, spentByCategory, yearPeriod } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { TransactionList } from '@/features/transactions/TransactionList'
import { categoryFill } from '@/ui/categoryColors'
import { IconButton, IconTile } from '@/ui/primitives'
import { Donut } from './Donut'
import { FlowPill, rowClass, Stepper, type Flow } from './parts'

export type Scope = 'month' | 'year'

/**
 * The ring is drawn in the colour of the flow (pink for expenses, green for income), strongest
 * for the largest category and lighter for each next one. The last step is also the shade of
 * the arc that groups the small categories.
 */
const SHADES = [1, 0.72, 0.5, 0.34, 0.2] as const
/** Smallest part of the ring an arc can take and still be seen and tapped. */
const MIN_ARC = 0.055
const shade = (i: number) => SHADES[Math.min(i, SHADES.length - 1)]!
const shareLabel = (value: number, total: number) => {
  const share = total ? Math.round((value / total) * 100) : 0
  return share < 1 && value > 0 ? '<1%' : `${share}%`
}

/**
 * Where the money of one month or year went (or came from): the total, a ring split by
 * category and the full list. Opening a category keeps the ring, with that category in focus,
 * and lists the transactions behind its amount.
 */
export function CategoriesTab({
  flow,
  onFlow,
  scope,
  onScope,
  cursor,
  onCursor,
  categoryId,
  onOpenCategory,
  onCloseCategory,
}: {
  flow: Flow
  onFlow: (f: Flow) => void
  scope: Scope
  onScope: (s: Scope) => void
  cursor: Date
  onCursor: (d: Date) => void
  categoryId: string | undefined
  onOpenCategory: (id: string) => void
  onCloseCategory: () => void
}) {
  const { baseCurrency: currency } = useSettings()
  const categories = useCategoryMap()
  const period = useMemo(() => (scope === 'month' ? monthPeriod(cursor) : yearPeriod(cursor)), [scope, cursor])
  const txs = useTransactions(period)
  const byCategory = useMemo(() => [...spentByCategory(txs, period, flow).entries()].sort((a, b) => b[1] - a[1]), [txs, period, flow])
  const total = byCategory.reduce((s, [, v]) => s + v, 0)
  const periodLabel = format(cursor, scope === 'month' ? 'MMMM yyyy' : 'yyyy')
  const tone = flow === 'expense' ? 'var(--color-accent-ink)' : 'var(--color-gain)'
  const arcs = useMemo(() => {
    const slices = donutSlices(byCategory, SHADES.length, MIN_ARC)
    // A category without an arc of its own is part of the arc that groups the small ones.
    const focus = categoryId === undefined ? undefined : slices.some((s) => s.id === categoryId) ? categoryId : null
    return slices.map((s, i) => {
      const id = s.id
      const selected = focus !== undefined && id === focus
      return {
        key: id ?? 'other',
        arc: s.arc,
        color: tone,
        opacity: id ? shade(i) : shade(SHADES.length),
        icon: id ? categories.get(id)?.icon : undefined,
        selected,
        onSelect: id ? (selected ? onCloseCategory : () => onOpenCategory(id)) : undefined,
      }
    })
  }, [byCategory, tone, categories, categoryId, onOpenCategory, onCloseCategory])
  /** Categories with an arc of their own; the ones after them share the last arc. */
  const named = arcs.filter((a) => a.key !== 'other').length

  if (categoryId) {
    const c = categories.get(categoryId)
    const own = txs.filter((t) => t.type === flow && t.categoryId === categoryId && inPeriod(t, period))
    const value = byCategory.find(([id]) => id === categoryId)?.[1] ?? 0
    return (
      <>
        <section className="mt-3 rounded-card bg-surface p-5" aria-label={c?.name ?? 'Category'}>
          <div className="flex items-center justify-between gap-3">
            <IconButton label="Back to categories" onClick={onCloseCategory} className="bg-chip">
              <ChevronLeft className="size-5" />
            </IconButton>
            <p className="text-sm text-muted">{periodLabel}</p>
          </div>
          <div className="mt-3">
            <Donut arcs={arcs}>
              <span className="max-w-full truncate text-sm font-semibold">{c?.name ?? 'Unknown'}</span>
              <span className="text-[26px] leading-tight font-bold tabular-nums">{formatMoney(value, currency)}</span>
              <span className="text-xs text-muted">
                {shareLabel(value, total)} of {flow === 'expense' ? 'expenses' : 'income'}
              </span>
            </Donut>
          </div>
        </section>
        <TransactionList key={`${categoryId}:${period.start}:${flow}`} txs={own} empty={`Nothing in ${periodLabel}.`} />
      </>
    )
  }

  return (
    <>
      <section className="mt-3 rounded-card bg-surface p-5" aria-label={flow === 'expense' ? 'Expenses' : 'Income'}>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">{periodLabel}</p>
          <FlowPill flow={flow} onChange={onFlow} />
        </div>
        <div className="mt-3">
          <Donut arcs={arcs}>
            <span className="text-sm text-muted">{flow === 'expense' ? 'Expenses' : 'Income'}</span>
            <span className="text-[26px] leading-tight font-bold tabular-nums">{formatMoney(total, currency)}</span>
          </Donut>
        </div>
      </section>

      <section className="mt-3 rounded-card bg-surface px-5 pt-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-full bg-chip p-1 text-sm font-semibold">
            {(['month', 'year'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={scope === s} onClick={() => onScope(s)} className={scope === s ? 'rounded-full bg-ink px-3 py-1.5 text-white' : 'px-3 py-1.5 text-muted'}>
                {s === 'month' ? 'Month' : 'Year'}
              </button>
            ))}
          </div>
          <Stepper label={format(cursor, scope === 'month' ? 'MMM yyyy' : 'yyyy')} onStep={(dir) => onCursor(scope === 'month' ? addMonths(cursor, dir) : addYears(cursor, dir))} />
        </div>
        <h2 className="sr-only">Categories</h2>
        {byCategory.length === 0 && <p className="py-4 text-sm text-muted">No {flow === 'expense' ? 'expenses' : 'income'} in {periodLabel}.</p>}
        {byCategory.map(([id, value], i) => {
          const c = categories.get(id)
          return (
            <button key={id} type="button" className={rowClass} onClick={() => onOpenCategory(id)}>
              <IconTile icon={c?.icon} fill={categoryFill(c)} />
              <span className="min-w-0 flex-1 truncate font-medium">{c?.name ?? 'Unknown'}</span>
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: tone, opacity: shade(i < named ? i : SHADES.length) }} aria-hidden />
              <span className="text-xs text-muted tabular-nums">{shareLabel(value, total)}</span>
              <span className="font-bold tabular-nums">{formatMoney(value, currency)}</span>
              <ChevronRight className="size-[18px] shrink-0 text-muted" aria-hidden />
            </button>
          )
        })}
      </section>
    </>
  )
}
