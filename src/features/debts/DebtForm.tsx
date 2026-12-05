import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '@/db/db'
import { useAccounts } from '@/db/hooks'
import { saveDebt } from '@/db/repo'
import { oldestAccount } from '@/domain/accounts'
import { parseAmount } from '@/domain/money'
import type { Debt } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { Button, Field, inputClass } from '@/ui/primitives'

const DAYS = Array.from({ length: 28 }, (_, i) => i + 1)
const amountText = (minor: number | undefined) => (minor ? (minor / 100).toFixed(2) : '')

/** Create or edit a debt, including its optional automatic monthly payment. */
export function DebtForm({ debt, currency, onDone, onRemove }: { debt?: Debt; currency: string; onDone: (id?: string) => void; onRemove?: () => void }) {
  const accounts = useAccounts()
  const schedule = useLiveQuery(() => (debt ? db.recurring.filter((r) => r.debtId === debt.id).first() : undefined), [debt?.id])
  const [lender, setLender] = useState(debt?.lender ?? '')
  const [balance, setBalance] = useState(amountText(debt?.balance))
  const [since, setSince] = useState(() => toDateInput(debt?.startDate ?? Date.now()))
  const [installment, setInstallment] = useState(amountText(debt?.installment))
  const [day, setDay] = useState(debt?.paymentDay ? String(debt.paymentDay) : '')
  const [rate, setRate] = useState(debt?.rateBps ? String(debt.rateBps / 100) : '')
  const [note, setNote] = useState(debt?.note ?? '')
  // `undefined` = not touched yet: follow the stored schedule once it loads.
  const [auto, setAuto] = useState<boolean>()
  const [autoAccount, setAutoAccount] = useState<string>()
  const [error, setError] = useState<string>()

  const autoOn = auto ?? Boolean(schedule)
  const account = autoAccount ?? schedule?.accountId ?? oldestAccount(accounts)?.id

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
    <div className="space-y-4 rounded-card bg-surface p-5">
      {!debt && <h2 className="text-lg font-semibold">New debt</h2>}
      <Field label="Who you owe">
        <input className={inputClass} value={lender} onChange={(e) => setLender(e.target.value)} placeholder="Bank, cooperative, a person…" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Owed (${currency})`}>
          <input className={inputClass} inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="12,000.00" />
        </Field>
        <Field label="As of">
          <DateField value={since} onChange={(v) => v && setSince(v)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Monthly payment">
          <input className={inputClass} inputMode="decimal" value={installment} onChange={(e) => setInstallment(e.target.value)} placeholder="Optional" />
        </Field>
        <Field label="Payment day">
          <select className={inputClass} value={day} onChange={(e) => setDay(e.target.value)}>
            <option value="">None</option>
            {DAYS.map((d) => (
              <option key={d} value={d}>Day {d}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Interest (% a year)" hint="Leave empty if there is none. Each payment first covers that month's interest.">
        <input className={inputClass} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Optional, e.g. 12" />
      </Field>
      <Field label="Note">
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
      </Field>

      <div className="rounded-tile bg-chip p-4">
        <div className="flex items-start gap-3">
          <input id="debt-auto" type="checkbox" className="mt-1 size-5 accent-ink" checked={autoOn} onChange={(e) => setAuto(e.target.checked)} aria-describedby="debt-auto-hint" />
          <div>
            <label htmlFor="debt-auto" className="block font-semibold">Record the payment every month</label>
            <p id="debt-auto-hint" className="text-sm text-muted">On the payment day, as an expense in "Debt payments". Stops when the debt is paid off.</p>
          </div>
        </div>
        {autoOn && (
          <Field label="Paid from">
            <select className={`${inputClass} mt-3`} value={account ?? ''} onChange={(e) => setAutoAccount(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>
        )}
      </div>

      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onRemove ?? (() => onDone())}>{onRemove ? 'Remove' : 'Cancel'}</Button>
        <Button variant="ink" onClick={submit}>Save debt</Button>
      </div>
    </div>
  )
}
