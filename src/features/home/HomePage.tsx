import { clsx } from 'clsx'
import { format } from 'date-fns'
import { ChevronRight, CreditCard, Eye, EyeOff, Inbox, Search, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useRef, useState, type TouchEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useBalances, useCaptures, useCategoryMap, useTransactions } from '@/db/hooks'
import { setSetting, useSettings } from '@/db/settings'
import { cardsDueSoon, dueText } from '@/domain/cards'
import { payCardPath } from '@/features/accounts/useCardReminders'
import { filterTransactions, monthPeriod, totals } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { clampMonth, monthKey, monthRange, parseMonthKey, stepMonth, swipeStep } from '@/domain/monthNav'
import { activeFilterCount, applyTxFilter, NO_FILTER } from '@/domain/txFilter'
import { FilterSheet } from '@/features/transactions/FilterSheet'
import { TransactionList, TypeChips, type TypeFilter } from '@/features/transactions/TransactionList'
import { BigAmount, Empty, inputClass } from '@/ui/primitives'
import { MonthGauges } from './MonthGauges'
import { MonthSheet } from './MonthSheet'

/** Touches that start this close to a screen edge belong to the system "back" gesture. */
const EDGE = 24
/** Places where a sideways drag already means something else. */
const NO_SWIPE = 'dialog, input, textarea, select, [role="tablist"]'

export function HomePage() {
  const settings = useSettings()
  const { accounts, total, available, savings, lent, hasSavings } = useBalances()
  const [now] = useState(() => Date.now())
  const all = useTransactions()
  const [params, setParams] = useSearchParams()
  /** Months that can be shown: from the oldest transaction (the list is newest first) to today. */
  const range = useMemo(() => monthRange(all.at(-1)?.date, now), [all, now])
  const monthStart = clampMonth(parseMonthKey(params.get('month')) ?? range.last, range)
  const month = useMemo(() => monthPeriod(monthStart), [monthStart])
  const thisMonth = monthStart === range.last
  /** The month lives in the URL, so "back" from a transaction returns to it. Replaced in place: swiping does not fill the history. */
  const showMonth = (start: number) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (start === range.last) next.delete('month')
        else next.set('month', monthKey(start))
        return next
      },
      { replace: true },
    )
  const [picking, setPicking] = useState(false)
  const touch = useRef<{ x: number; y: number; at: number } | undefined>(undefined)
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]
    const usable = e.touches.length === 1 && t && t.clientX > EDGE && t.clientX < window.innerWidth - EDGE && !(e.target as Element).closest(NO_SWIPE)
    touch.current = usable ? { x: t.clientX, y: t.clientY, at: e.timeStamp } : undefined
  }
  const onTouchEnd = (e: TouchEvent) => {
    const from = touch.current
    const t = e.changedTouches[0]
    touch.current = undefined
    if (!from || !t) return
    const dir = swipeStep({ dx: t.clientX - from.x, dy: t.clientY - from.y, ms: e.timeStamp - from.at })
    if (dir !== 0) showMonth(stepMonth(monthStart, dir, range))
  }
  const monthTxs = useTransactions(month)
  const [filter, setFilter] = useState<TypeFilter>('all')
  const [query, setQuery] = useState('')
  /** The list is always there; its search box and type filters appear on demand. */
  const [searching, setSearching] = useState(false)
  // Closing the search clears it, so the list is never filtered by something out of sight.
  const toggleSearch = () => {
    setSearching((s) => !s)
    setQuery('')
    setFilter('all')
    setFilters(NO_FILTER)
  }
  /** Date, category, account and amount filters, and the sort order; picked in the filter sheet. */
  const [filters, setFilters] = useState(NO_FILTER)
  const [filtering, setFiltering] = useState(false)
  const filterCount = activeFilterCount(filters)
  const categories = useCategoryMap()
  const pending = useCaptures(['pending', 'suggested', 'failed'])
  const matching = useMemo(() => filterTransactions(all, { type: filter, query }, (id) => categories.get(id)?.name), [all, filter, query, categories])
  const shown = useMemo(() => applyTxFilter(matching, filters, now), [matching, filters, now])
  const cardsDue = useMemo(() => cardsDueSoon(accounts, all, now), [accounts, all, now])
  const m = totals(monthTxs)
  const currency = settings.baseCurrency
  const hidden = settings.hideBalances
  const initial = (settings.displayName || 'D').slice(0, 1).toUpperCase()

  return (
    <div className="px-5 pt-6 pb-8" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={() => (touch.current = undefined)}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`${format(month.start, 'MMMM yyyy')}, change month`}
          onClick={() => setPicking(true)}
          className="mr-auto rounded-full bg-surface px-3.5 py-1.5 text-sm font-semibold"
        >
          <span aria-live="polite">{format(month.start, 'MMMM yyyy')}</span>
        </button>
        <Link to="/capture" aria-label={`Inbox, ${pending.length} to review`} className="relative grid size-10 shrink-0 place-items-center rounded-full bg-surface">
          <Inbox className="size-5" />
          {pending.length > 0 && (
            <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-loss px-1 text-[11px] font-bold text-white">
              {pending.length}
            </span>
          )}
        </Link>
        <Link to="/settings" aria-label="Settings" className="grid size-10 shrink-0 place-items-center rounded-full bg-gain-soft font-bold text-ink">
          {initial}
        </Link>
      </div>
      {/* The balance on the lead colour, as a card like the one in Wallet. */}
      <div className="mt-4 rounded-card bg-gain-soft p-6">
        <div className="flex items-center gap-1">
          <p className="text-[15px] text-ink/70">
            Total balance{hasSavings && <b className="ml-1.5 font-semibold text-ink tabular-nums">{hidden ? MASK : formatMoney(total, currency)}</b>}
          </p>
          <button
            type="button"
            onClick={() => void setSetting('hideBalances', !hidden)}
            aria-pressed={hidden}
            aria-label="Hide balances"
            className="-my-2 grid size-9 place-items-center rounded-full text-ink/70"
          >
            {hidden ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
        {hasSavings ? (
          <BalanceSplitBar available={hidden ? MASK : formatMoney(available, currency)} savings={hidden ? MASK : formatMoney(savings, currency)} shares={[available, savings]} />
        ) : hidden ? (
          <span className="block text-[44px] leading-tight font-bold tracking-tight">{MASK}</span>
        ) : (
          <BigAmount minor={total} currency={currency} className="block text-[44px] leading-tight" muted="text-ink/45" />
        )}
      </div>

      {/* The month summary goes away with the balances: its gauges would give the month away even without amounts. */}
      {!hidden && <MonthGauges totals={m} currency={currency} month={format(month.start, 'MMMM')} at={monthKey(month.start)} />}
      {lent !== 0 && (
        <Link to="/loans" className="mt-2.5 flex items-center gap-3 rounded-tile bg-surface py-3 pr-3 pl-5">
          <span className="flex-1 text-[15px] text-muted">Lent</span>
          <span className="text-[15px] font-bold tabular-nums">{hidden ? MASK : formatMoney(lent, currency)}</span>
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </Link>
      )}

      {cardsDue.map((c) => (
        <Link key={c.account.id} to={payCardPath(c.account.id)} className="mt-2.5 flex items-center gap-3 rounded-tile bg-accent-soft py-3 pr-3 pl-4">
          <CreditCard className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 text-sm">
            <b className="font-semibold">{c.account.name}</b> {dueText(c.daysLeft)}
            <span className="block font-bold tabular-nums">{hidden ? MASK : formatMoney(c.due, c.account.currency)}</span>
          </span>
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">Pay</span>
        </Link>
      ))}

      {pending.length > 0 && (
        <Link to="/capture" className="mt-3 flex items-center justify-between rounded-tile bg-gain-tint px-5 py-4">
          <span className="text-sm">
            {pending.length} {pending.length === 1 ? 'message needs' : 'messages need'} your review
          </span>
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">Review</span>
        </Link>
      )}

      {all.length === 0 ? (
        <>
          <h2 className="mt-9 text-[28px] font-semibold tracking-tight">Transactions</h2>
          <div className="mt-2">
            <Empty title="No transactions yet">Add your first expense or income with the + button below.</Empty>
          </div>
        </>
      ) : (
        <>
          <div className="mt-6 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-semibold tracking-tight">Transactions</h2>
              <p className="text-sm text-muted">
                {monthTxs.length} {thisMonth ? 'this month' : `in ${format(month.start, 'MMMM')}`}, {all.length} in all
              </p>
            </div>
            <button
              type="button"
              aria-expanded={searching}
              aria-controls="tx-search"
              aria-label={searching ? 'Close search and filters' : 'Search and filter'}
              onClick={toggleSearch}
              className={clsx('grid size-10 shrink-0 place-items-center rounded-full', searching ? 'bg-ink text-white' : 'bg-surface')}
            >
              {searching ? <X className="size-5" /> : <Search className="size-5" />}
            </button>
          </div>
          {searching && (
            <div id="tx-search" className="mt-3 space-y-3">
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search payee, note or category"
                    aria-label="Search transactions"
                    className={`${inputClass} pl-12`}
                  />
                </div>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={filterCount > 0 ? `Filters, ${filterCount} on` : 'Filters'}
                  onClick={() => setFiltering(true)}
                  className={clsx('relative grid size-13 shrink-0 place-items-center rounded-tile', filterCount > 0 ? 'bg-ink text-white' : 'border border-line bg-surface')}
                >
                  <SlidersHorizontal className="size-5" />
                  {filterCount > 0 && (
                    <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-ink">{filterCount}</span>
                  )}
                </button>
              </div>
              <TypeChips value={filter} onChange={setFilter} />
            </div>
          )}
          <TransactionList
            key={`${searching}:${month.start}:${filter}:${query}:${JSON.stringify(filters)}`}
            // The month's transactions; with the search open, every transaction, so an old one can be found without knowing its month.
            txs={searching ? shown : monthTxs}
            unordered={searching && (filters.sort === 'highest' || filters.sort === 'lowest')}
            empty={searching ? 'Try another search or filter.' : `No transactions in ${format(month.start, 'MMMM yyyy')}.`}
          />
          <FilterSheet
            open={filtering}
            onClose={() => setFiltering(false)}
            value={filters}
            onApply={(f) => {
              setFilters(f)
              setFiltering(false)
            }}
            txs={matching}
            currency={currency}
          />
        </>
      )}
      <MonthSheet
        open={picking}
        onClose={() => setPicking(false)}
        value={monthStart}
        range={range}
        onPick={(start) => {
          showMonth(start)
          setPicking(false)
        }}
      />
    </div>
  )
}

/**
 * Where the total sits, as one capsule on the balance card: the white part is money you can spend,
 * the rest is money set aside. Each part is as wide as its share, but never narrower than its text.
 * Opens Wallet.
 */
function BalanceSplitBar({ available, savings, shares }: { available: string; savings: string; shares: [number, number] }) {
  // Layout only (not money math): relative widths of the two parts.
  const a = Math.max(shares[0], 0)
  const s = Math.max(shares[1], 0)
  const part = (grow: number) => ({ flex: `${a + s > 0 ? grow : 1} 1 0%` })
  return (
    <Link to="/accounts" aria-label="Open Wallet" className="mt-3 flex rounded-card bg-surface/45 p-1.5">
      <span className="min-w-max rounded-[1.6rem] bg-surface px-4 py-3" style={part(a)}>
        <span className="block text-[13px] text-ink/70">Available</span>
        <span className="block text-2xl leading-tight font-bold tracking-tight tabular-nums">{available}</span>
      </span>
      <span className="min-w-max px-4 py-3" style={part(s)}>
        <span className="block text-[13px] text-ink/70">Savings</span>
        <span className="block text-2xl leading-tight font-bold tracking-tight tabular-nums">{savings}</span>
      </span>
    </Link>
  )
}

/** One figure of the month summary, as a tile. */
/** Shown in place of an amount while balances are hidden. */
const MASK = '••••'
