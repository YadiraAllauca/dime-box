import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useAccounts } from '@/db/hooks'
import { addDebtPayment, deleteDebt } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { oldestAccount } from '@/domain/accounts'
import { debtProjection } from '@/domain/debts'
import { formatMoney, parseAmount } from '@/domain/money'
import { TransactionList } from '@/features/transactions/TransactionList'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { BigAmount, Button, Card, Field, inputClass, Screen } from '@/ui/primitives'
import { DebtForm } from './DebtForm'
import { projectionText, rateText } from './debtText'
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
  const [paying, setPaying] = useState(false)
  const [now] = useState(() => Date.now())
  const projection = debtProjection(status.owed, debt, now)

  async function remove() {
    if (!confirm(`Remove the debt with ${debt.lender}? Its payments stay as expenses.`)) return
    await deleteDebt(debt.id)
    navigate('/debts', { replace: true })
  }

  const terms = [
    debt.installment && `${formatMoney(debt.installment, baseCurrency)} a month${debt.paymentDay ? ` on day ${debt.paymentDay}` : ''}`,
    debt.rateBps && `${rateText(debt.rateBps)}% a year`,
  ].filter(Boolean)

  return (
    <Screen back title={debt.lender}>
      <section className="rounded-card bg-accent-soft p-5">
        <p className="text-sm text-ink/70">{debt.paidOffAt ? 'Paid off' : 'Still owed'}</p>
        <BigAmount minor={status.owed} currency={baseCurrency} className="block text-[36px] leading-tight" muted="text-ink/45" />
        {terms.length > 0 && <p className="text-sm text-ink/70">{terms.join(', ')}</p>}
        <p className="mt-4 rounded-tile bg-surface/70 px-4 py-3 text-[15px] font-semibold">{projectionText(projection, baseCurrency)}</p>
        {projection.kind === 'ends' && projection.interest > 0 && (
          <p className="mt-2 text-sm text-ink/70">About {formatMoney(projection.interest, baseCurrency)} of interest still to pay.</p>
        )}
      </section>

      <Card className="mt-4">
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className="text-sm text-muted">Paid so far</dt>
            <dd className="font-bold tabular-nums">{formatMoney(status.paid, baseCurrency)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Of it, interest</dt>
            <dd className="font-bold tabular-nums">{formatMoney(status.interestPaid, baseCurrency)}</dd>
          </div>
        </dl>
        {debt.note && <p className="mt-4 text-sm text-muted">{debt.note}</p>}
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="gain" disabled={Boolean(debt.paidOffAt)} onClick={() => { setPaying((p) => !p); setEditing(false) }}>
          Record payment
        </Button>
        <Button variant="ghost" onClick={() => { setEditing((e) => !e); setPaying(false) }}>
          {editing ? 'Close' : 'Edit'}
        </Button>
      </div>

      {paying && <PaymentForm debtId={debt.id} suggested={Math.min(debt.installment ?? status.owed, status.owed)} currency={baseCurrency} onDone={() => setPaying(false)} />}
      {editing && (
        <div className="mt-4">
          <DebtForm debt={debt} currency={baseCurrency} onDone={() => setEditing(false)} onRemove={remove} />
        </div>
      )}

      <h2 className="mt-6 mb-3 text-lg font-semibold">Payments</h2>
      <TransactionList txs={payments} empty="No payments yet." />
    </Screen>
  )
}

function PaymentForm({ debtId, suggested, currency, onDone }: { debtId: string; suggested: number; currency: string; onDone: () => void }) {
  const accounts = useAccounts()
  const [amount, setAmount] = useState(suggested > 0 ? (suggested / 100).toFixed(2) : '')
  const [accountId, setAccountId] = useState<string>()
  const [date, setDate] = useState(() => toDateInput(Date.now()))
  const [error, setError] = useState<string>()
  const account = accountId ?? oldestAccount(accounts)?.id

  async function submit() {
    setError(undefined)
    const value = parseAmount(amount)
    if (!value || value <= 0) return setError('Enter an amount above zero.')
    if (!account) return setError('Create an account first.')
    try {
      await addDebtPayment(debtId, { amount: value, accountId: account, date: fromDateInput(date, 'noon') })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <Card className="mt-4 space-y-4">
      <Field label={`Amount (${currency})`}>
        <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">
          <select className={inputClass} value={account ?? ''} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Date">
          <DateField value={date} onChange={(v) => v && setDate(v)} />
        </Field>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <Button variant="ink" className="w-full" onClick={submit}>Save payment</Button>
    </Card>
  )
}
