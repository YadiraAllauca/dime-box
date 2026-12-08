import { clsx } from 'clsx'
import { format } from 'date-fns'
import { Link2, Pencil, Plus, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '@/db/db'
import { useNavigate, useParams } from 'react-router'
import { useAccounts } from '@/db/hooks'
import { addDebtPayment, deleteDebt } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { oldestAccount } from '@/domain/accounts'
import { debtProjection, nextPaymentDate } from '@/domain/debts'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import { TransactionList } from '@/features/transactions/TransactionList'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { BigAmount, Button, Field, IconButton, inputClass, Screen } from '@/ui/primitives'
import { AmountField, FormActions, FormCard, FormError } from '@/ui/form'
import { DebtForm } from './DebtForm'
import { rateText } from './debtText'
import { LinkPaymentsForm } from './LinkPaymentsForm'
import { useDebts, type DebtRow } from './useDebts'

/** `/debts/:id`: what is owed, the projection, payments, and editing. */
export function DebtDetailPage() {
  const { id = '' } = useParams()
  const rows = useDebts()
  if (!rows) return null
  const row = rows.find((r) => r.debt.id === id)
  if (!row) return <Screen back title="Debt"><p className="text-muted">This debt was removed.</p></Screen>
  return <DebtDetail key={id} row={row} />
}

function DebtDetail({ row: { debt, status, payments } }: { row: DebtRow }) {
  const navigate = useNavigate()
  const { baseCurrency } = useSettings()
  const [editing, setEditing] = useState(false)
  // One form at a time: a new payment, or linking ones already recorded.
  const [form, setForm] = useState<'pay' | 'link'>()
  const [now] = useState(() => Date.now())
  const projection = debtProjection(status.owed, debt, now)
  const autoPay = useLiveQuery(() => db.recurring.filter((r) => r.debtId === debt.id).count(), [debt.id])

  async function remove() {
    if (!confirm(`Remove the debt with ${debt.lender}? Its payments stay as expenses.`)) return
    await deleteDebt(debt.id)
    navigate('/debts', { replace: true })
  }

  const terms = [
    debt.installment && `${formatMoney(debt.installment, baseCurrency)} a month`,
    debt.paymentDay && `Day ${debt.paymentDay}`,
    debt.rateBps && `${rateText(debt.rateBps)}% a year`,
  ].filter(Boolean)
  // How much of what was borrowed is gone. Interest doesn't count: it never lowered the debt.
  const progress = debt.balance > 0 ? Math.min(100, Math.round((status.principalPaid / debt.balance) * 100)) : 100
  const paidOff = Boolean(debt.paidOffAt)
  const interestAhead = projection.kind === 'ends' ? projection.interest : 0

  return (
    <Screen
      back
      title={debt.lender}
      action={
        <IconButton label={editing ? 'Close' : 'Edit debt'} onClick={() => { setEditing((e) => !e); setForm(undefined) }}>
          {editing ? <X className="size-5" /> : <Pencil className="size-5" />}
        </IconButton>
      }
    >
      {editing ? (
        <DebtForm debt={debt} currency={baseCurrency} onDone={() => setEditing(false)} onRemove={remove} />
      ) : (
        <>
          <section className={clsx('rounded-card p-5', paidOff ? 'bg-gain-soft' : 'bg-accent-soft')} aria-label="Balance">
            <p className="text-sm text-ink/70">{paidOff ? 'Paid off' : 'Still owed'}</p>
            <BigAmount minor={status.owed} currency={baseCurrency} className="block text-[40px] leading-tight" muted="text-ink/45" />
            {terms.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Terms">
                {terms.map((t) => (
                  <li key={String(t)} className="rounded-full bg-surface/60 px-2.5 py-1 text-xs font-semibold text-ink/80">{t}</li>
                ))}
              </ul>
            )}

            <div className="mt-5 flex items-baseline justify-between text-sm">
              <span className="font-semibold">{progress}% paid off</span>
              <span className="text-ink/60">{formatMoney(status.principalPaid, baseCurrency)} of {formatMoney(debt.balance, baseCurrency)}</span>
            </div>
            {/* Ink is what's gone; the stripes are what's still owed. The text above says the same in words. */}
            <div className="mt-2 h-4 overflow-hidden rounded-full stripes-accent ring-1 ring-ink/5" aria-hidden>
              <div className={clsx('h-full rounded-full bg-ink', progress > 0 && 'min-w-4')} style={{ width: `${progress}%` }} />
            </div>

            {!paidOff && projection.kind === 'ends' ? (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-tile bg-surface/80 px-3.5 py-3">
                  <p className="text-xs text-ink/60">Debt-free in</p>
                  <p className="text-lg leading-tight font-bold">{format(projection.payoffDate, 'MMM yyyy')}</p>
                  <p className="text-xs text-ink/60">{projection.payments === 1 ? '1 payment left' : `${projection.payments} payments left`}</p>
                </div>
                <div className="rounded-tile bg-surface/80 px-3.5 py-3">
                  <p className="text-xs text-ink/60">Next payment</p>
                  <p className="text-lg leading-tight font-bold tabular-nums">
                    {formatMoney(projection.payments === 1 ? projection.lastPayment : (debt.installment ?? 0), baseCurrency)}
                  </p>
                  <p className="text-xs text-ink/60">{format(nextPaymentDate(debt, now), 'EEE, d MMM')}</p>
                </div>
              </div>
            ) : (
              !paidOff && <p className="mt-4 rounded-tile bg-surface/80 px-3.5 py-3 text-sm font-semibold">{endText(projection, baseCurrency)}</p>
            )}
          </section>

          <dl className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Paid" value={formatMoney(status.paid, baseCurrency)} />
            <Stat label="Interest paid" value={formatMoney(status.interestPaid, baseCurrency)} />
            <Stat label="Interest ahead" value={formatMoney(interestAhead, baseCurrency)} />
          </dl>
          {debt.note && <p className="mt-3 px-1 text-sm text-muted">{debt.note}</p>}

          {!paidOff && !form && (
            <div className="mt-4 space-y-2">
              <Button variant="ink" className="w-full" onClick={() => setForm('pay')}>
                <Plus className="size-5" /> Record payment
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => setForm('link')}>
                <Link2 className="size-5" /> Link existing payments
              </Button>
            </div>
          )}
          {form === 'link' && <LinkPaymentsForm debt={debt} payments={payments} currency={baseCurrency} onDone={() => setForm(undefined)} />}
          {form === 'pay' && (
            <PaymentForm
              debtId={debt.id}
              suggested={Math.min(debt.installment ?? status.owed, status.owed)}
              currency={baseCurrency}
              onDone={() => setForm(undefined)}
            />
          )}

          <h2 className="mt-6 mb-3 text-lg font-semibold">Payments</h2>
          {payments.length === 0 ? (
            <p className="rounded-card bg-surface p-5 text-sm text-muted">
              Each payment shows up here and lowers what you owe. Already recorded some as expenses? Link them above.{' '}
              {autoPay
                ? `The first one is recorded on its own on ${format(nextPaymentDate(debt, now), 'd MMM')}.`
                : debt.installment
                  ? 'Tap the pencil to record it every month on its own.'
                  : 'Add a monthly payment with the pencil to see when it ends.'}
            </p>
          ) : (
            <TransactionList txs={payments} />
          )}
        </>
      )}
    </Screen>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-tile bg-surface px-3 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="truncate text-[15px] font-bold tabular-nums">{value}</dd>
    </div>
  )
}

/** When it ends, said plainly. */
function endText(p: ReturnType<typeof debtProjection>, currency: string): string {
  switch (p.kind) {
    case 'ends':
      return `Debt-free in ${format(p.payoffDate, 'MMMM yyyy')}, ${p.payments === 1 ? '1 payment' : `${p.payments} payments`} left`
    case 'never':
      return `The payment doesn't cover the ${formatMoney(p.monthlyInterest, currency)} of monthly interest`
    case 'no-payment':
      return 'Add a monthly payment to see when it ends'
    case 'paid':
      return 'Paid off'
  }
}

function PaymentForm({ debtId, suggested, currency, onDone }: { debtId: string; suggested: number; currency: string; onDone: () => void }) {
  const accounts = useAccounts()
  const [amount, setAmount] = useState(amountInput(suggested > 0 ? suggested : undefined))
  const [accountId, setAccountId] = useState<string>()
  const [date, setDate] = useState(() => toDateInput(Date.now()))
  const [error, setError] = useState<string>()
  const account = accountId ?? oldestAccount(accounts)?.id
  const value = parseAmount(amount) ?? 0

  async function submit() {
    setError(undefined)
    if (!account) return setError('Create an account first.')
    try {
      await addDebtPayment(debtId, { amount: value, accountId: account, date: fromDateInput(date, 'noon') })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard title="New payment" className="mt-4">
      <AmountField label="You pay" value={amount} onChange={setAmount} currency={currency} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">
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
      <FormError message={error} />
      <FormActions onCancel={onDone} submitLabel="Save payment" onSubmit={submit} ready={value > 0} />
    </FormCard>
  )
}
