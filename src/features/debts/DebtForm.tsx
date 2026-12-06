import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import { useState } from 'react'
import { db } from '@/db/db'
import { useAccounts } from '@/db/hooks'
import { saveDebt } from '@/db/repo'
import { oldestAccount } from '@/domain/accounts'
import { debtProjection } from '@/domain/debts'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import type { Debt } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { Field, inputClass } from '@/ui/primitives'
import { AmountField, FormActions, FormCard, FormError, FormGroup, FormSummary } from '@/ui/form'
import { DayOfMonthPicker } from './DayOfMonthPicker'


/** Create or edit a debt, including its optional automatic monthly payment. */
export function DebtForm({ debt, currency, onDone, onRemove }: { debt?: Debt; currency: string; onDone: (id?: string) => void; onRemove?: () => void }) {
  const accounts = useAccounts()
  const schedule = useLiveQuery(() => (debt ? db.recurring.filter((r) => r.debtId === debt.id).first() : undefined), [debt?.id])
  const [lender, setLender] = useState(debt?.lender ?? '')
  const [balance, setBalance] = useState(amountInput(debt?.balance))
  const [since, setSince] = useState(() => toDateInput(debt?.startDate ?? Date.now()))
  const [installment, setInstallment] = useState(amountInput(debt?.installment))
  const [day, setDay] = useState(debt?.paymentDay ? String(debt.paymentDay) : '')
  const [rate, setRate] = useState(debt?.rateBps ? String(debt.rateBps / 100) : '')
  const [note, setNote] = useState(debt?.note ?? '')
  // `undefined` = not touched yet: follow the stored schedule once it loads.
  const [auto, setAuto] = useState<boolean>()
  const [autoAccount, setAutoAccount] = useState<string>()
  const [error, setError] = useState<string>()

  const autoOn = auto ?? Boolean(schedule)
  const account = autoAccount ?? schedule?.accountId ?? oldestAccount(accounts)?.id
  const [now] = useState(() => Date.now())

  const owedNow = parseAmount(balance) ?? 0
  const payNow = parseAmount(installment) ?? 0
  const bpsNow = parseAmount(rate) ?? 0
  const ready = lender.trim() !== '' && owedNow > 0

  // One plain sentence with where these terms lead. Only for new debts: an existing one
  // has payments already, and its detail page shows the real projection.
  let preview: { text: string; bad?: boolean } | undefined
  if (!debt && owedNow > 0 && payNow > 0) {
    const p = debtProjection(owedNow, { installment: payNow, rateBps: bpsNow || undefined, paymentDay: day ? Number(day) : undefined }, now)
    if (p.kind === 'ends') {
      const extra = p.interest > 0 ? `, ${formatMoney(p.interest, currency)} of it interest` : ''
      preview = { text: `Paid off in ${format(p.payoffDate, 'MMMM yyyy')}, after ${p.payments === 1 ? '1 payment' : `${p.payments} payments`}${extra}.` }
    } else if (p.kind === 'never') {
      preview = { text: `${formatMoney(payNow, currency)} doesn't cover the ${formatMoney(p.monthlyInterest, currency)} of monthly interest, so this never ends.`, bad: true }
    }
  }

  async function submit() {
    setError(undefined)
    const owed = parseAmount(balance)
    if (!owed || owed <= 0) return setError('Enter how much you owe, above zero.')
    const pay = installment.trim() ? parseAmount(installment) : undefined
    if (pay === null || (pay !== undefined && pay <= 0)) return setError('The monthly payment must be a number above zero.')
    // "12.5" % parses like money: 12.50 → 1250 basis points.
    const bps = rate.trim() ? parseAmount(rate) : undefined
    if (bps === null || (bps !== undefined && bps < 0)) return setError('The interest rate must be a number, like 12 or 12.5.')
    try {
      const id = await saveDebt({
        ...(debt ? { id: debt.id } : {}),
        lender,
        balance: owed,
        startDate: fromDateInput(since, 'noon'),
        ...(pay ? { installment: pay } : {}),
        ...(day ? { paymentDay: Number(day) } : {}),
        ...(bps ? { rateBps: bps } : {}),
        ...(note.trim() ? { note } : {}),
        ...(autoOn && account ? { autoPayAccountId: account } : {}),
      })
      onDone(id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard>
      <AmountField label={debt ? 'Owed when you added it' : 'You owe'} value={balance} onChange={setBalance} currency={currency} />

      <div className="grid grid-cols-2 gap-3">
        <Field label="To">
          <input className={inputClass} value={lender} onChange={(e) => setLender(e.target.value)} placeholder="Bank, a person…" autoComplete="off" />
        </Field>
        <Field label="As of">
          <DateField value={since} onChange={(v) => v && setSince(v)} />
        </Field>
      </div>

      <FormGroup title="Paying it back">
        <div className="relative grid grid-cols-2 gap-3">
          <Field label="Each month">
            <input className={inputClass} inputMode="decimal" value={installment} onChange={(e) => setInstallment(e.target.value)} placeholder="450.00" />
          </Field>
          <div>
            <label htmlFor="debt-day" className="mb-1.5 block text-sm font-medium text-muted">On</label>
            <DayOfMonthPicker id="debt-day" value={day} onChange={setDay} />
          </div>
        </div>
        <Field label="Interest, % a year (optional)">
          <input className={inputClass} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="No interest" />
        </Field>

        <div className="flex items-center justify-between gap-3">
          <div>
            <label htmlFor="debt-auto" className="block font-medium">Record it every month</label>
            <p id="debt-auto-hint" className="text-xs text-muted">As an expense on the payment day</p>
          </div>
          <input id="debt-auto" type="checkbox" className="size-5 shrink-0 accent-ink" checked={autoOn} onChange={(e) => setAuto(e.target.checked)} aria-describedby="debt-auto-hint" />
        </div>
        {autoOn && (
          <Field label="Paid from">
            <select className={inputClass} value={account ?? ''} onChange={(e) => setAutoAccount(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>
        )}

        {preview && <FormSummary tone={preview.bad ? 'loss' : 'accent'}>{preview.text}</FormSummary>}
      </FormGroup>

      <Field label="Note (optional)">
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Loan number, what it was for" />
      </Field>

      <FormError message={error} />
      <FormActions
        onCancel={onRemove ?? (() => onDone())}
        cancelLabel={onRemove ? 'Remove' : 'Cancel'}
        submitLabel={debt ? 'Save' : 'Add debt'}
        onSubmit={submit}
        ready={ready}
      />
    </FormCard>
  )
}
