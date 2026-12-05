import { useState } from 'react'
import { saveTempBudget } from '@/db/repo'
import { parseAmount } from '@/domain/money'
import type { TempBudget } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { Button, Field, inputClass } from '@/ui/primitives'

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
  const [limit, setLimit] = useState(budget ? (budget.limit / 100).toFixed(2) : '')
  const [start, setStart] = useState(() => toDateInput(budget?.startDate ?? Date.now()))
  const [end, setEnd] = useState(() => (budget ? toDateInput(budget.endDate) : ''))
  const [error, setError] = useState<string>()

  async function submit() {
    setError(undefined)
    const value = parseAmount(limit)
    if (!value || value <= 0) return setError('Enter a limit above zero.')
    if (!end) return setError('Pick the last day.')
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
    <div className="space-y-4 rounded-card bg-surface p-5">
      {!budget && <h2 className="text-lg font-semibold">New temporary budget</h2>}
      <Field label="Name">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Trip, birthday party…" />
      </Field>
      <Field label={`Limit (${currency})`}>
        <input className={inputClass} inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="300.00" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="First day">
          <DateField value={start} onChange={(v) => v && setStart(v)} />
        </Field>
        <Field label="Last day">
          <DateField value={end} min={start} onChange={setEnd} />
        </Field>
      </div>
      <p className="text-sm text-muted">Pick this budget on each expense that belongs to it. Once the last day has passed it becomes read-only.</p>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onRemove ?? onDone}>{onRemove ? 'Remove' : 'Cancel'}</Button>
        <Button variant="ink" onClick={submit}>Save budget</Button>
      </div>
    </div>
  )
}
