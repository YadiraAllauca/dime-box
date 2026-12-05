import { clsx } from 'clsx'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useLoans, useLoanTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { formatMoney } from '@/domain/money'
import { loansSummary, loanStatus, sortLoans } from '@/domain/loans'
import { BigAmount, Button, Empty, Screen } from '@/ui/primitives'
import { LoanForm } from './LoanForm'
import { dueText } from './loanText'

export function LoansPage() {
  const loans = useLoans()
  const txs = useLoanTransactions()
  const { baseCurrency } = useSettings()
  const [adding, setAdding] = useState(false)
  const [now] = useState(() => Date.now())

  const statuses = useMemo(() => sortLoans(loans.map((l) => loanStatus(l, txs, now))), [loans, txs, now])
  const summary = loansSummary(statuses)

  return (
    <Screen back title="Loans">
      <div className="rounded-card bg-gain-soft p-6">
        <p className="text-sm text-ink/70">Lent out now</p>
        <BigAmount minor={summary.lentOut} currency={baseCurrency} className="text-[40px] leading-tight" muted="text-ink/45" />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-tile bg-surface/70 px-4 py-3">
            <p className="text-xs text-ink/70">Expected back</p>
            <p className="font-bold tabular-nums">{formatMoney(summary.expectedBack, baseCurrency)}</p>
          </div>
          <div className="rounded-tile bg-surface/70 px-4 py-3">
            <p className="text-xs text-ink/70">Expected gain</p>
            <p className="font-bold tabular-nums">{formatMoney(summary.expectedGain, baseCurrency, { sign: true })}</p>
          </div>
        </div>
        {summary.overdue > 0 && (
          <p className="mt-3 text-sm font-semibold text-loss">
            {summary.overdue} {summary.overdue === 1 ? 'loan is' : 'loans are'} overdue
          </p>
        )}
      </div>

      <div className="mt-5">
        {adding ? (
          <LoanForm currency={baseCurrency} onDone={() => setAdding(false)} />
        ) : (
          <Button variant="gain" className="w-full" onClick={() => setAdding(true)}>
            New loan
          </Button>
        )}
      </div>

      {statuses.length === 0 && !adding && (
        <div className="mt-5">
          <Empty title="No loans yet">Record money you lend to see when it comes back and how much you gain.</Empty>
        </div>
      )}
      {statuses.length > 0 && (
        <div className="mt-5 rounded-card bg-surface px-4">
          {statuses.map((s) => (
            <Link key={s.loan.id} to={`/loans/${s.loan.id}`} className={clsx('flex items-center gap-4 border-b border-line py-4 last:border-b-0', s.state === 'repaid' && 'opacity-55')}>
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gain-tint text-[17px] font-bold">{s.loan.person.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-medium">{s.loan.person}</span>
                <span className={clsx('block truncate text-sm', s.state === 'overdue' ? 'font-semibold text-loss' : 'text-muted')}>{dueText(s)}</span>
              </span>
              <span className="text-right">
                <span className="block text-[17px] font-bold tabular-nums">{formatMoney(s.state === 'repaid' ? s.received : s.remaining, baseCurrency)}</span>
                <span className="block text-xs text-muted">{s.state === 'repaid' ? 'received' : `of ${formatMoney(s.expectedTotal, baseCurrency)}`}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </Screen>
  )
}
