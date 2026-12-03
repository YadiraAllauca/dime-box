import { format } from 'date-fns'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Inbox, Search } from 'lucide-react'
import { QuickAddSheet, type QuickAddType } from './QuickAddSheet'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useBalances, useCaptures, useCategoryMap, useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { filterTransactions, monthPeriod, totals } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { STATUS_LABEL } from '@/features/budgets/statusLabels'
import { useBudgetProgress } from '@/features/budgets/useBudgetProgress'
import { TransactionList, TypeChips, type TypeFilter } from '@/features/transactions/TransactionList'
import { BigAmount, Empty, inputClass } from '@/ui/primitives'

export function HomePage() {
  const settings = useSettings()
  const { total, available, savings, hasSavings } = useBalances()
  const [month] = useState(() => monthPeriod(Date.now()))
  const monthTxs = useTransactions(month)
  const all = useTransactions()
  const [filter, setFilter] = useState<TypeFilter>('all')
  const [query, setQuery] = useState('')
  const categories = useCategoryMap()
  const pending = useCaptures(['pending', 'suggested', 'failed'])
  const atRisk = useBudgetProgress().filter((p) => p.status !== 'ok')
  const shown = useMemo(() => filterTransactions(all, { type: filter, query }, (id) => categories.get(id)?.name), [all, filter, query, categories])
  const m = totals(monthTxs)
  const [adding, setAdding] = useState<QuickAddType>()
  const currency = settings.baseCurrency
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

      <p className="mt-8 text-[15px] text-muted">Total balance</p>
      <BigAmount minor={total} currency={currency} className="block text-[44px] leading-tight" muted="text-muted" />
      {hasSavings && (
        <Link to="/accounts" className="mt-2 flex gap-2 text-sm">
          <span className="rounded-full bg-gain-soft px-3 py-1.5">
            Available <b className="tabular-nums">{formatMoney(available, currency)}</b>
          </span>
          <span className="rounded-full bg-surface px-3 py-1.5">
            Savings <b className="tabular-nums">{formatMoney(savings, currency)}</b>
          </span>
        </Link>
      )}

      <div className="mt-6 grid grid-cols-3 gap-2.5">
        <QuickAction label="Expense" icon={<ArrowUpRight className="size-6" />} className="bg-accent" onClick={() => setAdding('expense')} />
        <QuickAction label="Income" icon={<ArrowDownLeft className="size-6" />} className="bg-gain-soft" onClick={() => setAdding('income')} />
        <QuickAction label="Transfer" icon={<ArrowLeftRight className="size-6" />} className="bg-surface" onClick={() => setAdding('transfer')} />
      </div>

      <Link to="/reports" className="mt-3 flex items-center justify-between rounded-tile bg-surface px-5 py-4">
        <span className="text-sm text-muted">{format(month.start, 'MMMM')}</span>
        <span className="flex gap-4 text-sm font-semibold tabular-nums">
          <span className="text-gain">{formatMoney(m.income, currency, { sign: true })}</span>
          <span className="text-loss">{formatMoney(-m.expense, currency)}</span>
        </span>
      </Link>

      {pending.length > 0 && (
        <Link to="/capture" className="mt-3 flex items-center justify-between rounded-tile bg-gain-tint px-5 py-4">
          <span className="text-sm">
            {pending.length} {pending.length === 1 ? 'message needs' : 'messages need'} your review
          </span>
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">Review</span>
        </Link>
      )}

      {atRisk.length > 0 && (
        <section className="mt-3 rounded-tile bg-surface p-4" aria-label="Budgets at risk">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Budgets at risk</h2>
            <Link to="/budgets" className="text-sm font-medium text-muted">See all</Link>
          </div>
          <ul className="mt-2 space-y-2">
            {atRisk.slice(0, 3).map((p) => {
              const status = STATUS_LABEL[p.status]
              const Icon = status.icon
              const name = categories.get(p.budget.categoryId)?.name ?? 'Category'
              return (
                <li key={p.budget.id}>
                  <Link to={`/budgets/${p.budget.id}`} className="flex items-center gap-3 text-sm">
                  <Icon className={`size-5 shrink-0 ${status.className}`} aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                  <span className={`font-semibold tabular-nums ${status.className}`}>
                    {p.remaining < 0 ? `${formatMoney(-p.remaining, currency)} over` : `${formatMoney(p.remaining, currency)} left`}
                  </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <h2 className="mt-9 text-[28px] font-semibold tracking-tight">Transactions</h2>
      {all.length === 0 ? (
        <div className="mt-2">
          <Empty title="No transactions yet">Add your first expense or income with the buttons above.</Empty>
        </div>
      ) : (
        <>
          <div className="relative mt-3">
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
          <div className="mt-3">
            <TypeChips value={filter} onChange={setFilter} />
          </div>
          <TransactionList txs={shown} empty="Try another search or filter." />
        </>
      )}
    </div>
  )
}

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
