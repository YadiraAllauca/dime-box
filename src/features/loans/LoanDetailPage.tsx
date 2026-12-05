import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { X } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { db } from '@/db/db'
import { useAccountMap, useAccounts } from '@/db/hooks'
import { addLoanPayment, closeLoan, deleteLoan, deleteTransaction, reopenLoan } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import { loanStatus, type LoanStatus } from '@/domain/loans'
import type { Transaction } from '@/domain/types'
import { DATE_FORMAT, DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { BigAmount, Button, Field, inputClass, Screen } from '@/ui/primitives'
import { AmountField, FormActions, FormCard, FormError, FormSummary } from '@/ui/form'
import { useGoBack } from '@/ui/useGoBack'
import { LoanForm } from './LoanForm'
import { dueText, gainPercent, termsText } from './loanText'
import { oldestAccount } from '@/domain/accounts'

const EMPTY: Transaction[] = []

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
  const payments = txs.filter((t) => !(t.type === 'transfer' && t.accountId === loan.accountId))
  const progress = s.expectedTotal > 0 ? Math.min(100, Math.round((s.received * 100) / s.expectedTotal)) : 0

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
    <Screen back title={loan.person}>
      <div className="rounded-card bg-surface p-6">
        <p className="text-sm text-muted">{s.state === 'repaid' ? 'Received in total' : 'Still expected'}</p>
        <BigAmount minor={s.state === 'repaid' ? s.received : s.remaining} currency={currency} className="text-[40px] leading-tight" />
        <p className={`mt-1 text-sm ${s.state === 'overdue' ? 'font-semibold text-loss' : 'text-muted'}`}>{dueText(s)}</p>

        <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-chip" aria-hidden>
          <span className="stripes-gain rounded-full" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-1.5 flex justify-between text-xs text-muted tabular-nums">
          <span>{formatMoney(s.received, currency)} received</span>
          <span>of {formatMoney(s.expectedTotal, currency)}</span>
        </p>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2">
        <Fact label="Lent" value={formatMoney(loan.principal, currency)} detail={`${format(loan.lentDate, DATE_FORMAT)}, from ${accounts.get(loan.accountId)?.name ?? '?'}`} />
        <Fact label="Still out" value={formatMoney(s.outstanding, currency)} detail="of the amount lent" />
        <Fact label={s.state === 'repaid' ? 'Gain' : 'Projected gain'} value={formatMoney(s.gain, currency, { sign: true })} detail={`${gainPercent(s)} of the amount lent`} />
        <Fact label="Time out" value={`${s.daysOut} ${s.daysOut === 1 ? 'day' : 'days'}`} detail={termsText(s)} />
      </dl>
      <Projection s={s} currency={currency} />
      {loan.note && <p className="mt-3 rounded-tile bg-surface px-5 py-4 text-sm">{loan.note}</p>}

      {error && <p role="alert" className="mt-3 text-sm font-medium text-loss">{error}</p>}

      <div className="mt-5">
        {mode === 'pay' && <PaymentForm s={s} currency={currency} onDone={() => setMode('view')} />}
        {mode === 'edit' && <LoanForm loan={loan} currency={currency} onDone={() => setMode('view')} />}
        {mode === 'view' && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="gain" onClick={() => setMode('pay')}>Record payment</Button>
            <Button variant="ghost" onClick={() => setMode('edit')}>Edit terms</Button>
            {s.canClose && (
              <Button variant="ink" className="col-span-2" onClick={run(() => closeLoan(loan.id))}>
                Mark as repaid ({formatMoney(s.remaining, currency)} less than expected)
              </Button>
            )}
            {loan.closedAt !== undefined && (
              <Button variant="ghost" className="col-span-2" onClick={run(() => reopenLoan(loan.id))}>
                Reopen loan
              </Button>
            )}
          </div>
        )}
      </div>

      <h2 className="mt-7 text-xl font-semibold">Payments</h2>
      {payments.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Nothing received yet.</p>
      ) : (
        <ul className="mt-2 rounded-card bg-surface px-4">
          {payments.map((t) => (
            <li key={t.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">{t.type === 'income' ? 'Interest' : 'Amount lent returned'}</span>
                <span className="block truncate text-sm text-muted">
                  {format(t.date, DATE_FORMAT)}, into {accounts.get(t.type === 'income' ? t.accountId : (t.toAccountId ?? ''))?.name ?? '?'}
                </span>
              </span>
              <span className={`font-bold tabular-nums ${t.type === 'income' ? 'text-gain' : ''}`}>{formatMoney(t.amount, currency, { sign: true })}</span>
              <button
                type="button"
                aria-label="Delete payment"
                onClick={() => confirm('Delete this payment?') && void deleteTransaction(t.id)}
                className="grid size-9 place-items-center rounded-full bg-chip text-muted"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Button variant="danger" className="mt-7 w-full" onClick={remove}>
        Delete loan
      </Button>
    </Screen>
  )
}

function Fact({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-tile bg-surface px-4 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-[17px] font-bold tabular-nums">{value}</dd>
      <dd className="truncate text-xs text-muted">{detail}</dd>
    </div>
  )
}

/** What the loan adds up to in plain words. */
function Projection({ s, currency }: { s: LoanStatus; currency: string }) {
  if (s.state === 'repaid') return null
  const total = formatMoney(s.expectedTotal, currency)
  const gain = s.gain > 0 ? `${formatMoney(s.gain, currency)} more than you lent (${gainPercent(s)})` : 'the same amount you lent'
  const open = s.loan.rateBps !== undefined && s.loan.dueDate === undefined
  return (
    <p className="mt-3 rounded-tile bg-gain-tint px-5 py-4 text-sm">
      {open
        ? `As of today ${s.loan.person} owes you ${total} in total: ${gain}. It keeps growing until it is paid back.`
        : s.loan.dueDate !== undefined
          ? `If ${s.loan.person} pays by ${format(s.loan.dueDate, DATE_FORMAT)}, you get ${total} in total: ${gain}.`
          : `When ${s.loan.person} pays, you get ${total} in total: ${gain}.`}
    </p>
  )
}

function PaymentForm({ s, currency, onDone }: { s: LoanStatus; currency: string; onDone: () => void }) {
  const accounts = useAccounts()
  const [amount, setAmount] = useState(amountInput(s.remaining > 0 ? s.remaining : undefined))
  const [accountId, setAccountId] = useState(s.loan.accountId)
  const [date, setDate] = useState(() => toDateInput(Date.now()))
  const [error, setError] = useState<string>()
  const account = accounts.find((a) => a.id === accountId)?.id ?? oldestAccount(accounts)?.id
  const value = parseAmount(amount) ?? 0
  const interest = Math.max(0, value - s.outstanding)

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
    <FormCard title="Payment received">
      <AmountField label={`${s.loan.person} pays you`} value={amount} onChange={setAmount} currency={currency} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Into">
          <select className={inputClass} value={account ?? ''} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Field>
        <Field label="On">
          <DateField value={date} onChange={(v) => v && setDate(v)} />
        </Field>
      </div>
      {value > 0 && (
        <FormSummary>
          {interest === 0
            ? `${formatMoney(s.outstanding - value, currency)} of the amount lent still out after this.`
            : interest === value
              ? 'All of it counts as interest.'
              : `Covers what's still out, plus ${formatMoney(interest, currency)} of interest.`}
        </FormSummary>
      )}
      <FormError message={error} />
      <FormActions onCancel={onDone} submitLabel="Save payment" onSubmit={submit} ready={value > 0} />
    </FormCard>
  )
}
