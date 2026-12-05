import { useState } from 'react'
import { useAccounts } from '@/db/hooks'
import { saveGoal } from '@/db/repo'
import { parseAmount } from '@/domain/money'
import type { Goal } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { Button, Field, inputClass } from '@/ui/primitives'

export function GoalForm({
  goal,
  initialName = '',
  currency,
  onDone,
  onRemove,
}: {
  goal?: Goal
  /** Pre-filled name when starting from an example. */
  initialName?: string
  currency: string
  onDone: () => void
  onRemove?: () => void
}) {
  const accounts = useAccounts()
  const [name, setName] = useState(goal?.name ?? initialName)
  const [target, setTarget] = useState(goal ? (goal.target / 100).toFixed(2) : '')
  const [by, setBy] = useState(goal?.targetDate ? toDateInput(goal.targetDate) : '')
  const [accountId, setAccountId] = useState(goal?.accountId ?? accounts.find((a) => a.kind === 'savings')?.id ?? '')
  const [error, setError] = useState<string>()

  async function submit() {
    setError(undefined)
    const value = parseAmount(target)
    if (!value || value <= 0) return setError('Enter a target above zero.')
    try {
      await saveGoal({
        ...(goal ? { id: goal.id } : {}),
        name,
        target: value,
        ...(by ? { targetDate: fromDateInput(by, 'end') } : {}),
        ...(accountId ? { accountId } : {}),
      })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="space-y-4 rounded-card bg-surface p-5">
      {!goal && <h2 className="text-lg font-semibold">New goal</h2>}
      <Field label="What for">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Build the house, trip to Colombia…" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Target (${currency})`}>
          <input className={inputClass} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="3,000.00" />
        </Field>
        <Field label="By">
          <DateField value={by} onChange={setBy} clearable placeholder="No date" />
        </Field>
      </div>
      <Field label="Saved in" hint="The balance of this account counts as saved for the goal.">
        <select className={inputClass} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          <option value="">Not linked yet</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </Field>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onRemove ?? onDone}>{onRemove ? 'Remove' : 'Cancel'}</Button>
        <Button variant="ink" onClick={submit}>Save goal</Button>
      </div>
    </div>
  )
}
