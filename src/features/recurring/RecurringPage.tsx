import { clsx } from 'clsx'
import { format } from 'date-fns'
import { useState } from 'react'
import { useAccounts, useCategories, useRecurring } from '@/db/hooks'
import { deleteRecurring, runRecurring, saveRecurring } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { formatMoney, parseAmount, toMajor } from '@/domain/money'
import { nextOccurrence } from '@/domain/recurring'
import type { Recurring, RecurringFrequency } from '@/domain/types'
import { CategoryPicker } from '@/features/transactions/CategoryPicker'
import { categoryFill } from '@/ui/categoryColors'
import { DATE_FORMAT, DateField } from '@/ui/DateField'
import { Button, Empty, Field, IconTile, inputClass, Screen, Segmented } from '@/ui/primitives'
import { oldestAccount } from '@/domain/accounts'

const TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income', tone: 'gain' },
  { value: 'transfer', label: 'Transfer' },
] as const

const FREQUENCIES: Array<{ value: RecurringFrequency; label: string }> = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month' },
  { value: 'yearly', label: 'Every year' },
]

const toInput = (ts: number) => format(ts, 'yyyy-MM-dd')
const day = (ts: number) => format(ts, DATE_FORMAT)

/** `yyyy-MM-dd` from a date input → that local day at the given time. */
function fromInput(value: string, hours: number, minutes = 0, seconds = 0, ms = 0): number {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y!, m! - 1, d!, hours, minutes, seconds, ms).getTime()
}

export function RecurringPage() {
  const rules = useRecurring()
  const categories = useCategories()
  const accounts = useAccounts(true)
  const { baseCurrency } = useSettings()
  /** `{}` = new schedule, a schedule = editing it, `null` = list only. */
  const [editing, setEditing] = useState<Partial<Recurring> | null>(null)

  return (
    <Screen back title="Recurring">
      {editing ? (
        <RecurringForm key={editing.id ?? 'new'} initial={editing} currency={baseCurrency} onDone={() => setEditing(null)} />
      ) : (
        <Button variant="gain" className="w-full" onClick={() => setEditing({})}>
          New recurring
        </Button>
      )}

      {rules.length === 0 && !editing && (
        <div className="mt-5">
          <Empty title="Nothing repeats yet">Add rent, a subscription, your salary or a transfer to savings once, and Dime Box records it on each date.</Empty>
        </div>
      )}
      {rules.length > 0 && (
        <div className="mt-5 rounded-card bg-surface px-4">
          {rules.map((r) => {
            const category = categories.find((c) => c.id === r.categoryId)
            const name = (id: string | undefined) => accounts.find((a) => a.id === id)?.name ?? '?'
            const transfer = r.type === 'transfer'
            const next = nextOccurrence(r)
            const rhythm = FREQUENCIES.find((f) => f.value === r.frequency)?.label
            return (
              <button key={r.id} type="button" onClick={() => setEditing(r)} className="flex w-full items-center gap-4 border-b border-line py-4 text-left last:border-b-0">
                {transfer ? <IconTile icon="transfer" tone="chip" /> : <IconTile icon={category?.icon} fill={categoryFill(category)} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-medium">{r.payee || (transfer ? 'Transfer' : category?.name) || (r.type === 'income' ? 'Income' : 'Expense')}</span>
                  <span className="block truncate text-sm text-muted">
                    {rhythm}, {next ? `next ${day(next)}` : `ended ${r.endDate ? day(r.endDate) : ''}`}
                    {next && r.endDate ? `, until ${day(r.endDate)}` : ''}
                  </span>
                  <span className="block truncate text-sm text-muted">{transfer ? `${name(r.accountId)} → ${name(r.toAccountId)}` : name(r.accountId)}</span>
                </span>
                <span className={clsx('text-[17px] font-bold tabular-nums', transfer && 'text-muted')}>
                  {formatMoney(r.type === 'expense' ? -r.amount : r.amount, baseCurrency, { sign: r.type === 'income' })}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </Screen>
  )
}

function RecurringForm({ initial, currency, onDone }: { initial: Partial<Recurring>; currency: string; onDone: () => void }) {
  const accounts = useAccounts()
  const [type, setType] = useState<Recurring['type']>(initial.type ?? 'expense')
  const [amount, setAmount] = useState(initial.amount ? toMajor(initial.amount).toFixed(2) : '')
  const [categoryId, setCategoryId] = useState(initial.categoryId)
  const [accountId, setAccountId] = useState(initial.accountId ?? '')
  const [toAccountId, setToAccountId] = useState(initial.toAccountId ?? '')
  const [payee, setPayee] = useState(initial.payee ?? '')
  const [frequency, setFrequency] = useState<RecurringFrequency>(initial.frequency ?? 'monthly')
  const [start, setStart] = useState(() => toInput(initial.startDate ?? Date.now()))
  const [end, setEnd] = useState(initial.endDate ? toInput(initial.endDate) : '')
  const [error, setError] = useState<string>()

  const transfer = type === 'transfer'
  const account = accounts.find((a) => a.id === accountId)?.id ?? oldestAccount(accounts)?.id
  const toAccount = accounts.find((a) => a.id === toAccountId && a.id !== account)?.id

  async function submit() {
    setError(undefined)
    const value = parseAmount(amount)
    if (!value || value <= 0) return setError('Enter an amount above zero.')
    if (!account) return setError('Add an account first.')
    if (transfer ? !toAccount : !categoryId) return setError(transfer ? 'Pick the account the money goes to.' : 'Pick a category.')
    if (!start) return setError('Pick a start date.')
    try {
      await saveRecurring({
        ...(initial.id ? { id: initial.id } : {}),
        type,
        amount: value,
        accountId: account,
        ...(transfer ? { toAccountId: toAccount } : { categoryId }),
        payee,
        frequency,
        // Noon keeps the day stable across daylight-saving changes.
        startDate: fromInput(start, 12),
        ...(end ? { endDate: fromInput(end, 23, 59, 59, 999) } : {}),
      })
      // Record what is already due (today's, or everything since a past start date).
      await runRecurring()
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function remove() {
    if (!initial.id || !confirm('Delete this recurring? Transactions already created are kept.')) return
    await deleteRecurring(initial.id)
    onDone()
  }

  return (
    <div className="space-y-4 rounded-card bg-surface p-5">
      <Segmented label="Type" value={type} options={TYPES} onChange={(t) => { setType(t); setCategoryId(undefined) }} />
      <Field label={`Amount (${currency})`}>
        <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="800.00" />
      </Field>
      <Field label="Name">
        <input className={inputClass} value={payee} onChange={(e) => setPayee(e.target.value)} placeholder={transfer ? 'Monthly savings… (optional)' : 'Rent, Netflix… (optional)'} />
      </Field>
      {type !== 'transfer' && <CategoryPicker kind={type} value={categoryId} onChange={setCategoryId} onCard />}
      <Field label={transfer ? 'From account' : 'Account'}>
        <select className={inputClass} value={account ?? ''} onChange={(e) => setAccountId(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </Field>
      {transfer && (
        <Field label="To account">
          <select className={inputClass} value={toAccount ?? ''} onChange={(e) => setToAccountId(e.target.value)}>
            <option value="" disabled>Choose an account</option>
            {accounts.filter((a) => a.id !== account).map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Repeats">
        <select className={inputClass} value={frequency} onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}>
          {FREQUENCIES.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From" hint={initial.id ? "The start date can't be changed." : 'A past date also records the ones already due.'}>
          <DateField value={start} onChange={setStart} disabled={Boolean(initial.id)} />
        </Field>
        <Field label="Until" hint="Optional. Empty repeats with no end.">
          <DateField value={end} min={start} onChange={setEnd} clearable placeholder="No end" />
        </Field>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button variant="ink" onClick={submit}>{initial.id ? 'Save' : 'Add recurring'}</Button>
      </div>
      {initial.id && (
        <Button variant="danger" className="w-full" onClick={remove}>
          Delete recurring
        </Button>
      )}
    </div>
  )
}
