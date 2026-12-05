import { differenceInCalendarMonths } from 'date-fns'
import { useState } from 'react'
import { useAccounts } from '@/db/hooks'
import { saveGoal } from '@/db/repo'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import type { Goal } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { AmountField, FormActions, FormCard, FormError, FormGroup, FormSummary } from '@/ui/form'
import { Field, inputClass } from '@/ui/primitives'

const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })

export function GoalForm({ goal, currency, onDone, onRemove }: { goal?: Goal; currency: string; onDone: () => void; onRemove?: () => void }) {
  const accounts = useAccounts()
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(amountInput(goal?.target))
  const [by, setBy] = useState(goal?.targetDate ? toDateInput(goal.targetDate) : '')
  const [accountId, setAccountId] = useState(goal?.accountId ?? accounts.find((a) => a.kind === 'savings')?.id ?? '')
  const [error, setError] = useState<string>()
  const [now] = useState(() => Date.now())

  const value = parseAmount(target) ?? 0
  const ready = name.trim() !== '' && value > 0
  const byDate = by ? fromDateInput(by, 'end') : undefined
  const months = byDate ? Math.max(1, differenceInCalendarMonths(byDate, now)) : undefined
  // Rounded up so saving this much each month really gets there.
  const perMonth = months ? Math.ceil(value / months) : undefined

  async function submit() {
    setError(undefined)
    try {
      await saveGoal({
        ...(goal ? { id: goal.id } : {}),
        name,
        target: value,
        ...(byDate ? { targetDate: byDate } : {}),
        ...(accountId ? { accountId } : {}),
      })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard title={goal ? undefined : 'New goal'}>
      <AmountField label="You want to save" value={target} onChange={setTarget} currency={currency} />
      <Field label="For">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Build the house, trip to Colombia…" autoComplete="off" />
      </Field>

      <FormGroup title="Getting there">
        <Field label="By (optional)">
          <DateField value={by} onChange={setBy} clearable placeholder="No date" />
        </Field>
        <Field label="Saved in" hint="This account's balance counts as saved for the goal.">
          <select className={inputClass} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">Not linked yet</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Field>
        {value > 0 && perMonth && byDate && (
          <FormSummary>
            About {formatMoney(perMonth, currency)} a month to have {formatMoney(value, currency)} by {monthFmt.format(byDate)}.
          </FormSummary>
        )}
      </FormGroup>

      <FormError message={error} />
      <FormActions
        onCancel={onRemove ?? onDone}
        cancelLabel={onRemove ? 'Remove' : 'Cancel'}
        submitLabel={goal ? 'Save' : 'Add goal'}
        onSubmit={submit}
        ready={ready}
      />
    </FormCard>
  )
}
