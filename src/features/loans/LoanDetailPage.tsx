import { clsx } from 'clsx'
import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownLeft, Banknote, CalendarDays, CircleAlert, CircleCheck, Clock, Hourglass, type LucideIcon, Pencil, Percent, Plus, RotateCcw, Trash2, TrendingUp, Wallet, X } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { db } from '@/db/db'
import { useAccountMap, useAccounts } from '@/db/hooks'
import { addLoanPayment, closeLoan, deleteLoan, deleteTransaction, reopenLoan } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { oldestAccount } from '@/domain/accounts'
import { loanStatus, type LoanStatus } from '@/domain/loans'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import type { Transaction } from '@/domain/types'
import { DATE_FORMAT, DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { AmountField, FormActions, FormCard, FormError, FormSummary } from '@/ui/form'
import { BigAmount, Button, IconButton, inputClass, Screen } from '@/ui/primitives'
import { useGoBack } from '@/ui/useGoBack'
import { LoanForm } from './LoanForm'
import { dueChip, gainPercent, termsText } from './loanText'

const EMPTY: Transaction[] = []

/**
 * One loan: what is still expected, how far it is, its payments. Laid out like a debt: the
 * pencil in the header edits the terms (and deletes the loan), the main button records a payment.
 */
export function LoanDetailPage() {
  const { id = '' } = useParams()
  const goBack = useGoBack()
  const { baseCurrency: currency } = useSettings()
  // `null` while loading; `undefined` when the loan doesn't exist.
  const loan = useLiveQuery(() => db.loans.get(id), [id], null)
  const txs = useLiveQuery(() => db.transactions.where('loanId').equals(id).toArray().then((t) => t.sort((a, b) => b.date - a.date)), [id]) ?? EMPTY
  const accounts = useAccountMap()
  const [mode, setMode] = useState<'view' | 'pay' | 'edit'>('view')
  const [now] = useState(() => Date.now())
  const [error, setError] = useState<string>()

  if (loan === null) return null
  if (!loan) return <Screen back title="Loan"><p className="text-muted">This loan no longer exists.</p></Screen>

  const s = loanStatus(loan, txs, now)
  const repaid = s.state === 'repaid'
  const payments = txs.filter((t) => !(t.type === 'transfer' && t.accountId === loan.accountId))
  const progress = s.expectedTotal > 0 ? Math.min(100, Math.round((s.received * 100) / s.expectedTotal)) : 0
  const StateIcon = repaid ? CircleCheck : s.state === 'overdue' ? CircleAlert : CalendarDays

  const run = (action: () => Promise<void>) => async () => {
    setError(undefined)
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function remove() {
    if (!confirm(`Delete the loan to ${loan!.person} and all its movements? Balances go back as if it was never lent.`)) return
    await deleteLoan(loan!.id)
    goBack()
  }

  return (
    <Screen
      back
      title={loan.person}
      action={
        <IconButton label={mode === 'edit' ? 'Close' : 'Edit loan'} onClick={() => setMode((m) => (m === 'edit' ? 'view' : 'edit'))}>
          {mode === 'edit' ? <X className="size-5" /> : <Pencil className="size-5" />}
        </IconButton>
      }
    >
      {mode === 'edit' ? (
        <LoanForm loan={loan} currency={currency} onDone={() => setMode('view')} onRemove={remove} />
      ) : (
        <>
          <section className="rounded-card bg-gain-soft p-5" aria-label="Status">
            <p className="text-sm text-ink/70">{repaid ? 'Received' : 'Still expected'}</p>
            <BigAmount minor={repaid ? s.received : s.remaining} currency={currency} className="block text-[40px] leading-tight" muted="text-ink/45" />
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Terms">
              <Chip Icon={StateIcon} alert={s.state === 'overdue'}>{dueChip(s)}</Chip>
              {loan.rateBps !== undefined && <Chip Icon={Percent}>{termsText(s)}</Chip>}
              {s.gain > 0 && (
                <Chip Icon={TrendingUp}>
                  {formatMoney(s.gain, currency, { sign: true })} ({gainPercent(s)})
                </Chip>
              )}
            </ul>

            <div className="mt-5 flex items-baseline justify-between text-sm">
              <span className="font-semibold">{progress}% back</span>
              <span className="text-ink/60 tabular-nums">
                {formatMoney(s.received, currency)} of {formatMoney(s.expectedTotal, currency)}
              </span>
            </div>
            {/* Ink is what came back; the stripes are what is still out. The text above says the same in words. */}
            <div className="mt-2 h-4 overflow-hidden rounded-full stripes-gain ring-1 ring-ink/5" aria-hidden>
              <div className={clsx('h-full rounded-full bg-ink', progress > 0 && 'min-w-4')} style={{ width: `${progress}%` }} />
            </div>
          </section>

          <dl className="mt-3 grid grid-cols-3 gap-2">
            <Stat Icon={Banknote} label="Lent" value={formatMoney(loan.principal, currency)} />
            <Stat Icon={Hourglass} label="Still out" value={formatMoney(s.outstanding, currency)} />
            <Stat Icon={Clock} label="Time out" value={`${s.daysOut} ${s.daysOut === 1 ? 'day' : 'days'}`} />
          </dl>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm text-muted">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden />
              <span className="sr-only">Lent on</span>
              {format(loan.lentDate, DATE_FORMAT)}
            </span>
            <span className="flex min-w-0 items-center gap-1.5">
              <Wallet className="size-4 shrink-0" aria-hidden />
              <span className="sr-only">From</span>
              <span className="truncate">{accounts.get(loan.accountId)?.name ?? '?'}</span>
            </span>
          </p>
          {loan.note && <p className="mt-2 px-1 text-sm text-muted">{loan.note}</p>}

          {error && <p role="alert" className="mt-3 text-sm font-medium text-loss">{error}</p>}

          {mode === 'pay' ? (
            <div className="mt-4">
              <PaymentForm s={s} currency={currency} onDone={() => setMode('view')} />
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {!repaid && (
                <Button variant="ink" className="w-full" onClick={() => setMode('pay')}>
                  <Plus className="size-5" /> Record payment
                </Button>
              )}
              {s.canClose && (
                <Button variant="ghost" className="w-full" onClick={run(() => closeLoan(loan.id))}>
                  <CircleCheck className="size-5" /> Accept as repaid, {formatMoney(s.remaining, currency)} short
                </Button>
              )}
              {loan.closedAt !== undefined && (
                <Button variant="ghost" className="w-full" onClick={run(() => reopenLoan(loan.id))}>
                  <RotateCcw className="size-5" /> Reopen
                </Button>
              )}
            </div>
          )}

          <h2 className="mt-6 mb-3 text-lg font-semibold">Payments</h2>
          {payments.length === 0 ? (
            <p className="rounded-card bg-surface p-5 text-sm text-muted">Nothing received yet.</p>
          ) : (
            <ul className="rounded-card bg-surface px-4">
              {payments.map((t) => {
                const interest = t.type === 'income'
                const Icon = interest ? Percent : ArrowDownLeft
                return (
                  <li key={t.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                    <span className={clsx('grid size-10 shrink-0 place-items-center rounded-full', interest ? 'bg-gain-tint' : 'bg-chip')}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">{interest ? 'Interest' : 'Returned'}</span>
                      <span className="block truncate text-sm text-muted">
                        {format(t.date, DATE_FORMAT)} · {accounts.get(interest ? t.accountId : (t.toAccountId ?? ''))?.name ?? '?'}
                      </span>
                    </span>
                    <span className={clsx('font-bold tabular-nums', interest && 'text-gain-ink')}>{formatMoney(t.amount, currency, { sign: true })}</span>
                    <button
                      type="button"
                      aria-label="Delete payment"
                      onClick={() => confirm('Delete this payment?') && void deleteTransaction(t.id)}
                      className="grid size-10 shrink-0 place-items-center rounded-full text-muted"
                    >
                      <Trash2 className="size-[18px]" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </Screen>
  )
}

function Chip({ Icon, alert, children }: { Icon: LucideIcon; alert?: boolean; children: React.ReactNode }) {
  return (
    <li className={clsx('flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', alert ? 'bg-loss text-white' : 'bg-surface/60 text-ink/80')}>
      <Icon className="size-3.5" aria-hidden />
      {children}
    </li>
  )
}

function Stat({ Icon, label, value }: { Icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-tile bg-surface px-3 py-3">
      <dt className="flex items-center gap-1 text-xs text-muted">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-[15px] font-bold tabular-nums">{value}</dd>
    </div>
  )
}

/**
 * A payment in three inputs: the amount (filled with what is still expected, with one-tap
 * shortcuts), the account it lands in and the day. The line under them says how it splits.
 */
function PaymentForm({ s, currency, onDone }: { s: LoanStatus; currency: string; onDone: () => void }) {
  const accounts = useAccounts()
  const [amount, setAmount] = useState(amountInput(s.remaining > 0 ? s.remaining : undefined))
  const [accountId, setAccountId] = useState(s.loan.accountId)
  const [date, setDate] = useState(() => toDateInput(Date.now()))
  const [error, setError] = useState<string>()
  const account = accounts.find((a) => a.id === accountId)?.id ?? oldestAccount(accounts)?.id
  const value = parseAmount(amount) ?? 0
  const interest = Math.max(0, value - s.outstanding)
  /** One-tap amounts: everything expected, or just the amount lent when interest is on top of it. */
  const shortcuts = [
    { label: 'All', minor: s.remaining },
    { label: 'Amount lent', minor: s.outstanding },
  ].filter((o, i, all) => o.minor > 0 && all.findIndex((x) => x.minor === o.minor) === i)

  async function submit() {
    if (!account) return setError('Add an account first.')
    try {
      await addLoanPayment(s.loan.id, { amount: value, accountId: account, date: fromDateInput(date, 'noon') })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard>
      <div className="space-y-3">
        <AmountField label="Payment" value={amount} onChange={setAmount} currency={currency} />
        {shortcuts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {shortcuts.map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={value === o.minor}
                onClick={() => setAmount(amountInput(o.minor))}
                className={clsx('rounded-full px-3.5 py-2 text-sm font-semibold tabular-nums', value === o.minor ? 'bg-ink text-white' : 'bg-chip')}
              >
                {o.label} · {formatMoney(o.minor, currency)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="relative block">
          <span className="sr-only">Into</span>
          <Wallet className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <select className={clsx(inputClass, 'pr-2 pl-11')} value={account ?? ''} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>
        <DateField value={date} min={toDateInput(s.loan.lentDate)} onChange={(v) => v && setDate(v)} />
      </div>
      {value > 0 && (
        <FormSummary>
          {interest === 0
            ? `${formatMoney(s.outstanding - value, currency)} still out after this`
            : interest === value
              ? 'All interest'
              : `Returns the amount lent + ${formatMoney(interest, currency)} interest`}
        </FormSummary>
      )}
      <FormError message={error} />
      <FormActions onCancel={onDone} submitLabel="Save payment" onSubmit={submit} ready={value > 0} />
    </FormCard>
  )
}
