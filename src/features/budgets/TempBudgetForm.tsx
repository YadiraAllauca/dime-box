import { differenceInCalendarDays } from 'date-fns'
import { useState } from 'react'
import { saveTempBudget } from '@/db/repo'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import type { TempBudget } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { AmountField, FormActions, FormCard, FormError, FormGroup, FormSummary } from '@/ui/form'
import { Field, inputClass } from '@/ui/primitives'

/** Create or edit a temporary budget: name, limit and the days it covers. */
export function TempBudgetForm({
  budget,
  currency,
  onDone,
  onRemove,
}: {
  budget?: TempBudget
  currency: string
  onDone: () => void
  onRemove?: () => void
}) {
  const [name, setName] = useState(budget?.name ?? '')
  const [limit, setLimit] = useState(amountInput(budget?.limit))
  const [start, setStart] = useState(() => toDateInput(budget?.startDate ?? Date.now()))
  const [end, setEnd] = useState(() => (budget ? toDateInput(budget.endDate) : ''))
  const [error, setError] = useState<string>()

  const value = parseAmount(limit) ?? 0
  const ready = name.trim() !== '' && value > 0 && end !== ''
  const days = end ? differenceInCalendarDays(fromDateInput(end, 'noon'), fromDateInput(start, 'noon')) + 1 : 0

  async function submit() {
    setError(undefined)
    try {
      await saveTempBudget({
        ...(budget ? { id: budget.id } : {}),
        name,
        limit: value,
        startDate: fromDateInput(start, 'start'),
        endDate: fromDateInput(end, 'end'),
      })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard title={budget ? undefined : 'New temporary budget'}>
      <AmountField label="You can spend" value={limit} onChange={setLimit} currency={currency} />
      <Field label="On">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Trip, birthday party…" autoComplete="off" />
      </Field>

      <FormGroup title="When">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First day">
            <DateField value={start} onChange={(v) => v && setStart(v)} />
          </Field>
          <Field label="Last day">
            <DateField value={end} min={start} onChange={setEnd} placeholder="Pick a day" />
          </Field>
        </div>
        {value > 0 && days > 0 && (
          <FormSummary tone="accent">
            {days === 1 ? `${formatMoney(value, currency)} for one day.` : `About ${formatMoney(Math.floor(value / days), currency)} a day for ${days} days.`} Pick it on each
            expense that belongs to it.
          </FormSummary>
        )}
      </FormGroup>

      <FormError message={error} />
      <FormActions
        onCancel={onRemove ?? onDone}
        cancelLabel={onRemove ? 'Remove' : 'Cancel'}
        submitLabel={budget ? 'Save' : 'Add budget'}
        onSubmit={submit}
        ready={ready}
      />
    </FormCard>
  )
}
