import { clsx } from 'clsx'
import { format } from 'date-fns'
import { ChevronRight, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useSettings } from '@/db/settings'
import { debtProjection } from '@/domain/debts'
import { formatMoney } from '@/domain/money'
import { BigAmount, Empty, IconButton, Screen } from '@/ui/primitives'
import { DebtForm } from './DebtForm'
import { projectionText } from './debtText'
import { useDebts, type DebtRow } from './useDebts'

/** `/debts`: what is owed, by whom, and when it ends. */
export function DebtsPage() {
  const { baseCurrency } = useSettings()
  const rows = useDebts()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [now] = useState(() => Date.now())

  const open = (rows ?? []).filter((r) => !r.debt.paidOffAt)
  const paidOff = (rows ?? []).filter((r) => r.debt.paidOffAt).sort((a, b) => b.debt.paidOffAt! - a.debt.paidOffAt!)
  const owed = open.reduce((s, r) => s + r.status.owed, 0)
  const monthly = open.reduce((s, r) => s + (r.debt.installment ?? 0), 0)
  const projections = open.map((r) => debtProjection(r.status.owed, r.debt, now))
  // Debt-free date: the last payoff among open debts, only when every one of them ends.
  const freeBy = projections.every((p) => p.kind === 'ends')
    ? Math.max(...projections.map((p) => (p.kind === 'ends' ? p.payoffDate : 0)))
    : undefined

  return (
    <Screen
      back
      title="Debts"
      action={
        <IconButton label={adding ? 'Cancel' : 'New debt'} onClick={() => setAdding((a) => !a)}>
          {adding ? <X className="size-5" /> : <Plus className="size-5" />}
        </IconButton>
      }
    >
      {open.length > 0 && (
        <section className="rounded-card bg-accent-soft p-5" aria-label="Total owed">
          <p className="text-sm text-ink/70">You owe</p>
          <BigAmount minor={owed} currency={baseCurrency} className="block text-[36px] leading-tight" muted="text-ink/45" />
          {monthly > 0 && <p className="text-sm text-ink/70">{formatMoney(monthly, baseCurrency)} a month in payments</p>}
          {freeBy !== undefined && open.length > 0 && (
            <p className="mt-4 rounded-tile bg-surface/70 px-4 py-3 text-[15px] font-semibold">Debt-free in {format(freeBy, 'MMMM yyyy')}</p>
          )}
        </section>
      )}

      {adding && (
        <div className="mt-4">
          <DebtForm
            currency={baseCurrency}
            onDone={(id) => {
              setAdding(false)
              if (id) navigate(`/debts/${id}`)
            }}
          />
        </div>
      )}

      {rows && rows.length === 0 && !adding && (
        <Empty title="No debts">
          Add what you owe, the monthly payment and the interest, and see how many payments are left and when you're done.
        </Empty>
      )}

      {open.length > 0 && (
        <div className="mt-4 space-y-3">
          {open.map((r) => (
            <DebtCard key={r.debt.id} row={r} currency={baseCurrency} now={now} />
          ))}
        </div>
      )}

      {paidOff.length > 0 && (
        <section className="mt-7">
          <h2 className="text-lg font-semibold">Paid off</h2>
          <div className="mt-3 space-y-3">
            {paidOff.map((r) => (
              <DebtCard key={r.debt.id} row={r} currency={baseCurrency} now={now} />
            ))}
          </div>
        </section>
      )}
    </Screen>
  )
}

function DebtCard({ row: { debt, status }, currency, now }: { row: DebtRow; currency: string; now: number }) {
  const done = Boolean(debt.paidOffAt)
  const share = status.principalPaid + status.owed > 0 ? status.principalPaid / (status.principalPaid + status.owed) : 1
  return (
    <Link to={`/debts/${debt.id}`} className={clsx('block rounded-card bg-surface p-4', done && 'opacity-75')}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{debt.lender}</p>
          <p className="text-sm text-muted">
            {done ? `Paid off ${format(debt.paidOffAt!, 'd MMM yyyy')}` : projectionText(debtProjection(status.owed, debt, now), currency)}
          </p>
        </div>
        <p className="text-right font-bold tabular-nums">{formatMoney(status.owed, currency)}</p>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full stripes" aria-hidden>
        <div className="h-full rounded-full bg-gain" style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
      <p className="mt-2 text-sm text-muted">{Math.round(share * 100)}% paid</p>
    </Link>
  )
}
