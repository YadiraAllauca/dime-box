import { useState } from 'react'
import { useAccounts } from '@/db/hooks'
import { addLoan, updateLoan } from '@/db/repo'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import { daysBetween, loanInterest } from '@/domain/loans'
import type { Loan } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { Field, inputClass, Segmented } from '@/ui/primitives'
import { AmountField, FormActions, FormCard, FormError, FormGroup, FormSummary } from '@/ui/form'
import { oldestAccount } from '@/domain/accounts'

const RETURN_KINDS = [
  { value: 'none', label: 'No interest', tone: 'gain' },
  { value: 'total', label: 'Fixed total', tone: 'gain' },
  { value: 'rate', label: 'Rate', tone: 'gain' },
] as const
type ReturnKind = (typeof RETURN_KINDS)[number]['value']

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })


/** New loan, or the terms of an existing one (its amount, account and date can't change). */
export function LoanForm({ loan, currency, onDone, onRemove }: { loan?: Loan; currency: string; onDone: () => void; onRemove?: () => void }) {
  const accounts = useAccounts()
  const [person, setPerson] = useState(loan?.person ?? '')
  const [amount, setAmount] = useState(amountInput(loan?.principal))
  const [accountId, setAccountId] = useState('')
  const [lent, setLent] = useState(() => toDateInput(loan?.lentDate ?? Date.now()))
  const [due, setDue] = useState(loan?.dueDate ? toDateInput(loan.dueDate) : '')
  const [kind, setKind] = useState<ReturnKind>(() => {
    if (loan?.rateBps !== undefined) return 'rate'
    if (loan && loan.expectedTotal !== loan.principal) return 'total'
    return 'none'
  })
  const [total, setTotal] = useState(amountInput(loan?.expectedTotal))
  // A rate is kept in basis points; "5.5" (%) parses to 550, the same way "5.50" parses to cents.
  const [rate, setRate] = useState(loan?.rateBps !== undefined ? (loan.rateBps / 100).toString() : '')
  const [per, setPer] = useState<'month' | 'year'>(loan?.ratePer ?? 'month')
  const [note, setNote] = useState(loan?.note ?? '')
  const [error, setError] = useState<string>()

  const account = accounts.find((a) => a.id === accountId)?.id ?? oldestAccount(accounts)?.id
  const principal = loan?.principal ?? parseAmount(amount) ?? 0
  const lentDate = loan?.lentDate ?? fromDateInput(lent, 'noon')
  const dueDate = due ? fromDateInput(due, 'end') : undefined
  const bps = parseAmount(rate)

  const expected = parseAmount(total)
  const who = person.trim() || 'They'

  // One plain sentence with what these terms add up to, shown before saving.
  let preview: string | undefined
  if (principal > 0) {
    const by = dueDate ? ` by ${dateFmt.format(dueDate)}` : ''
    if (kind === 'none') preview = `${who} pays you back ${formatMoney(principal, currency)}${by}.`
    else if (kind === 'total' && expected && expected >= principal)
      preview = `${who} pays you back ${formatMoney(expected, currency)}${by}, ${formatMoney(expected - principal, currency)} more than you lend.`
    else if (kind === 'rate' && bps !== null && bps >= 0)
      preview = dueDate
        ? `${who} pays you back ${formatMoney(principal + loanInterest(principal, bps, per, daysBetween(lentDate, dueDate)), currency)}${by}.`
        : `Grows ${formatMoney(loanInterest(principal, bps, per, per === 'month' ? 30 : 365), currency)} each ${per} until it's paid back.`
  }
  const ready = person.trim() !== '' && principal > 0

  async function submit() {
    setError(undefined)
    const terms = {
      person,
      note,
      ...(dueDate !== undefined ? { dueDate } : {}),
      ...(kind === 'rate' ? { rateBps: bps ?? -1, ratePer: per } : { expectedTotal: kind === 'none' ? principal : (expected ?? 0) }),
    }
    try {
      if (loan) await updateLoan(loan.id, terms)
      else {
        if (!account) return setError('Add an account first.')
        await addLoan({ ...terms, principal, accountId: account, lentDate })
      }
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard>
      {!loan && <AmountField label="You lend" value={amount} onChange={setAmount} currency={currency} />}

      <Field label="To">
        <input className={inputClass} value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Who you lent to" autoComplete="off" />
      </Field>

      {!loan && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="From account">
            <select className={inputClass} value={account ?? ''} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>
          <Field label="On">
            <DateField value={lent} onChange={(v) => v && setLent(v)} />
          </Field>
        </div>
      )}

      <FormGroup title="Getting it back">
        <Field label="By (optional)">
          <DateField value={due} min={toDateInput(lentDate)} onChange={setDue} clearable placeholder="No agreed date" />
        </Field>
        <Segmented label="Interest" value={kind} options={RETURN_KINDS} onChange={setKind} />
        {kind === 'total' && (
          <Field label={`Total they pay back (${currency})`}>
            <input
              className={inputClass}
              inputMode="decimal"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="550.00"
            />
          </Field>
        )}
        {kind === 'rate' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Interest (%)">
              <input className={inputClass} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="5" />
            </Field>
            <fieldset>
              <legend className="mb-1.5 block text-sm font-medium text-muted">Per</legend>
              <div className="flex h-13 gap-1 rounded-tile bg-surface p-1">
                {(['month', 'year'] as const).map((p) => (
                  <button key={p} type="button" aria-pressed={per === p} onClick={() => setPer(p)} className={per === p ? 'flex-1 rounded-2xl bg-ink text-[15px] font-semibold text-white' : 'flex-1 text-[15px] font-semibold text-muted'}>
                    {p === 'month' ? 'Month' : 'Year'}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}
        {preview && <FormSummary>{preview}</FormSummary>}
      </FormGroup>

      <Field label="Note (optional)">
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What it was for" />
      </Field>

      <FormError message={error} />
      <FormActions onCancel={onRemove ?? onDone} cancelLabel={onRemove ? 'Delete' : 'Cancel'} submitLabel={loan ? 'Save' : 'Add loan'} onSubmit={submit} ready={ready} />
    </FormCard>
  )
}
