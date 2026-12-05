import { useState } from 'react'
import { useAccounts } from '@/db/hooks'
import { addLoan, updateLoan } from '@/db/repo'
import { formatMoney, parseAmount } from '@/domain/money'
import { daysBetween, loanInterest } from '@/domain/loans'
import type { Loan } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { Button, Field, inputClass, Segmented } from '@/ui/primitives'
import { oldestAccount } from '@/domain/accounts'

const RETURN_KINDS = [
  { value: 'total', label: 'Total amount', tone: 'gain' },
  { value: 'rate', label: 'Interest rate', tone: 'gain' },
] as const

const money = (minor: number | undefined) => (minor ? (minor / 100).toFixed(2) : '')

/** New loan, or the terms of an existing one (its amount, account and date can't change). */
export function LoanForm({ loan, currency, onDone }: { loan?: Loan; currency: string; onDone: () => void }) {
  const accounts = useAccounts()
  const [person, setPerson] = useState(loan?.person ?? '')
  const [amount, setAmount] = useState(money(loan?.principal))
  const [accountId, setAccountId] = useState('')
  const [lent, setLent] = useState(() => toDateInput(loan?.lentDate ?? Date.now()))
  const [due, setDue] = useState(loan?.dueDate ? toDateInput(loan.dueDate) : '')
  const [kind, setKind] = useState<'total' | 'rate'>(loan?.rateBps !== undefined ? 'rate' : 'total')
  const [total, setTotal] = useState(money(loan?.expectedTotal))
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

  // What these terms add up to, shown before saving.
  let preview: string | undefined
  if (principal > 0 && kind === 'total') {
    const expected = parseAmount(total)
    if (expected && expected >= principal) preview = `${formatMoney(expected - principal, currency)} more than you lend.`
  } else if (principal > 0 && bps !== null && bps >= 0) {
    preview = dueDate
      ? `You'd get ${formatMoney(principal + loanInterest(principal, bps, per, daysBetween(lentDate, dueDate)), currency)} back on the return date.`
      : `Grows ${formatMoney(loanInterest(principal, bps, per, per === 'month' ? 30 : 365), currency)} each ${per} until it is paid back.`
  }

  async function submit() {
    setError(undefined)
    const terms = {
      person,
      note,
      ...(dueDate !== undefined ? { dueDate } : {}),
      ...(kind === 'total' ? { expectedTotal: parseAmount(total) ?? 0 } : { rateBps: bps ?? -1, ratePer: per }),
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
    <div className="space-y-4 rounded-card bg-surface p-5">
      <Field label="Who you lent to">
        <input className={inputClass} value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Name" />
      </Field>
      {!loan && (
        <>
          <Field label={`Amount lent (${currency})`}>
            <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="500.00" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="From account">
              <select className={inputClass} value={account ?? ''} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Lent on">
              <DateField value={lent} onChange={(v) => v && setLent(v)} />
            </Field>
          </div>
        </>
      )}
      <Field label="Expected back on" hint="Optional. Leave empty if there is no agreed date.">
        <DateField value={due} min={toDateInput(lentDate)} onChange={setDue} clearable placeholder="No date" />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted">What you expect back</p>
        <Segmented label="What you expect back" value={kind} options={RETURN_KINDS} onChange={setKind} />
      </div>
      {kind === 'total' ? (
        <Field label={`Total to get back (${currency})`} hint="The amount lent plus any interest. Same as the amount lent if there is none.">
          <input className={inputClass} inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="550.00" />
        </Field>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Interest (%)">
            <input className={inputClass} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="5" />
          </Field>
          <Field label="Per">
            <select className={inputClass} value={per} onChange={(e) => setPer(e.target.value as 'month' | 'year')}>
              <option value="month">Month</option>
              <option value="year">Year</option>
            </select>
          </Field>
        </div>
      )}
      {preview && <p className="rounded-tile bg-gain-tint px-4 py-3 text-sm">{preview}</p>}
      <Field label="Note">
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
      </Field>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button variant="ink" onClick={submit}>{loan ? 'Save' : 'Add loan'}</Button>
      </div>
    </div>
  )
}
