import { clsx } from 'clsx'
import { format } from 'date-fns'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, Eye, EyeOff, Inbox, Search, ChevronDown } from 'lucide-react'
import { QuickAddSheet, type QuickAddType } from './QuickAddSheet'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useBalances, useCaptures, useCategoryMap, useTransactions } from '@/db/hooks'
import { setSetting, useSettings } from '@/db/settings'
import { filterTransactions, monthPeriod, totals } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { TransactionList, TypeChips, type TypeFilter } from '@/features/transactions/TransactionList'
import { BigAmount, Empty, inputClass } from '@/ui/primitives'

export function HomePage() {
  const settings = useSettings()
  const { total, available, savings, lent, hasSavings } = useBalances()
  const [month] = useState(() => monthPeriod(Date.now()))
  const monthTxs = useTransactions(month)
  const all = useTransactions()
  const [filter, setFilter] = useState<TypeFilter>('all')
  const [query, setQuery] = useState('')
  /** The list, with its search and filters, stays folded away until asked for. */
  const [listOpen, setListOpen] = useState(false)
  const categories = useCategoryMap()
  const pending = useCaptures(['pending', 'suggested', 'failed'])
  const shown = useMemo(() => filterTransactions(all, { type: filter, query }, (id) => categories.get(id)?.name), [all, filter, query, categories])
  const m = totals(monthTxs)
  const [adding, setAdding] = useState<QuickAddType>()
  const currency = settings.baseCurrency
  const hidden = settings.hideBalances
  const initial = (settings.displayName || 'D').slice(0, 1).toUpperCase()

  return (
    <div className="px-5 pt-6 pb-8">
      <header className="flex items-center justify-between">
        <Link to="/settings" aria-label="Settings" className="grid size-14 place-items-center rounded-full bg-gain-soft text-xl font-bold text-ink">
          {initial}
        </Link>
        <div className="flex gap-2">
        <Link
          to="/capture"
          aria-label={`Inbox, ${pending.length} to review`}
          className={`relative ${round}`}
        >
          <Inbox className="size-6" />
          {pending.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 grid min-w-6 place-items-center rounded-full bg-loss px-1.5 text-xs font-bold text-white">
              {pending.length}
            </span>
          )}
        </Link>
        </div>
      </header>

      <QuickAddSheet type={adding} onClose={() => setAdding(undefined)} />

      <div className="mt-7 flex items-center gap-2">
        <p className="text-[15px] text-muted">
          Total balance{hasSavings && <b className="ml-1.5 font-semibold text-ink tabular-nums">{hidden ? MASK : formatMoney(total, currency)}</b>}
        </p>
        <button
          type="button"
          onClick={() => void setSetting('hideBalances', !hidden)}
          aria-pressed={hidden}
          aria-label="Hide balances"
          className="-my-2 grid size-9 place-items-center rounded-full text-muted"
        >
          {hidden ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      </div>
      {hasSavings ? (
        <BalanceSplitBar available={hidden ? MASK : formatMoney(available, currency)} savings={hidden ? MASK : formatMoney(savings, currency)} shares={[available, savings]} />
      ) : hidden ? (
        <span className="block text-[44px] leading-tight font-bold tracking-tight">{MASK}</span>
      ) : (
        <BigAmount minor={total} currency={currency} className="block text-[44px] leading-tight" muted="text-muted" />
      )}
      {lent !== 0 && (
        <Link to="/loans" className="mt-2 flex items-center gap-3 rounded-tile bg-surface py-3 pr-3 pl-5">
          <span className="flex-1 text-[15px] text-muted">Lent</span>
          <span className="text-[15px] font-bold tabular-nums">{hidden ? MASK : formatMoney(lent, currency)}</span>
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </Link>
      )}

      <div className="mt-6 grid grid-cols-3 gap-2.5">
        <QuickAction label="Expense" icon={<ArrowUpRight className="size-6" />} className="bg-accent" onClick={() => setAdding('expense')} />
        <QuickAction label="Income" icon={<ArrowDownLeft className="size-6" />} className="bg-gain-soft" onClick={() => setAdding('income')} />
        <QuickAction label="Transfer" icon={<ArrowLeftRight className="size-6" />} className="bg-surface" onClick={() => setAdding('transfer')} />
      </div>

      <Link to="/reports" aria-label={`${format(month.start, 'MMMM')} report`} className="mt-3 flex items-center gap-3 rounded-tile bg-surface py-3 pr-3 pl-5">
        <span className="flex-1 text-[15px] font-semibold">{format(month.start, 'MMMM')}</span>
        <MonthFigure label="Income" amount={formatMoney(m.income, currency)} icon={<ArrowDownLeft className="size-3.5" />} tone="bg-gain-soft" />
        <MonthFigure label="Spent" amount={formatMoney(m.expense, currency)} icon={<ArrowUpRight className="size-3.5" />} tone="bg-accent" />
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </Link>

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
            <Empty title="No transactions yet">Add your first expense or income with the buttons above.</Empty>
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            aria-expanded={listOpen}
            aria-controls="tx-list"
            onClick={() => setListOpen((o) => !o)}
            className="mt-6 flex w-full items-center gap-3 rounded-card bg-surface px-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-ink"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold">Transactions</span>
              <span className="block text-sm text-muted">
                {monthTxs.length === 1 ? '1 this month' : `${monthTxs.length} this month`}, {all.length} in all
              </span>
            </span>
            <ChevronDown className={clsx('size-5 shrink-0 text-muted transition-transform', listOpen && 'rotate-180')} aria-hidden />
          </button>
          {listOpen && (
            <div id="tx-list">
              <div className="mt-3 space-y-3">
                <div className="relative">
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
                <TypeChips value={filter} onChange={setFilter} />
              </div>
              <TransactionList key={`${filter}:${query}`} txs={shown} empty="Try another search or filter." />
            </div>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Where the total sits, as one capsule: the green part is money you can spend, the white
 * rest is money set aside. Each part is as wide as its share, but never narrower than its text.
 * Opens Wallet.
 */
function BalanceSplitBar({ available, savings, shares }: { available: string; savings: string; shares: [number, number] }) {
  // Layout only (not money math): relative widths of the two parts.
  const a = Math.max(shares[0], 0)
  const s = Math.max(shares[1], 0)
  const part = (grow: number) => ({ flex: `${a + s > 0 ? grow : 1} 1 0%` })
  return (
    <Link to="/accounts" aria-label="Open Wallet" className="mt-2 flex rounded-card bg-surface p-1.5">
      <span className="min-w-max rounded-[1.6rem] bg-gain-soft px-4 py-3" style={part(a)}>
        <span className="block text-[13px] text-ink/70">Available</span>
        <span className="block text-2xl leading-tight font-bold tracking-tight tabular-nums">{available}</span>
      </span>
      <span className="min-w-max px-4 py-3" style={part(s)}>
        <span className="block text-[13px] text-muted">Savings</span>
        <span className="block text-2xl leading-tight font-bold tracking-tight tabular-nums">{savings}</span>
      </span>
    </Link>
  )
}

/** One figure of the month summary; the icon chip repeats the Income / Expense button above it. */
function MonthFigure({ label, amount, icon, tone }: { label: string; amount: string; icon: ReactNode; tone: string }) {
  return (
    <span className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
      <span className={`grid size-6 shrink-0 place-items-center rounded-full ${tone}`} aria-hidden>
        {icon}
      </span>
      <span className="sr-only">{label}</span>
      {amount}
    </span>
  )
}

/** Shown in place of an amount while balances are hidden. */
const MASK = '••••'

const round = 'grid size-14 place-items-center rounded-full bg-surface'

function QuickAction({ label, icon, className, onClick }: { label: string; icon: ReactNode; className: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className={`flex flex-col items-start gap-3 rounded-card p-3 pb-4 text-left font-semibold active:scale-[0.98] ${className}`}
    >
      <span className="grid size-12 place-items-center rounded-full bg-paper">{icon}</span>
      {label}
    </button>
  )
}
