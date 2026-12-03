import { clsx } from 'clsx'
import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { db } from '@/db/db'
import { useAccounts, useCategories } from '@/db/hooks'
import { addTransaction, deleteTransaction, updateTransaction } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { formatMoney } from '@/domain/money'
import type { Transaction, TransactionType } from '@/domain/types'
import { CategoryIcon } from '@/ui/CategoryIcon'
import { categoryFill } from '@/ui/categoryColors'
import { Keypad } from '@/ui/Keypad'
import { BigAmount, Button, Field, IconButton, inputClass, Screen, Segmented } from '@/ui/primitives'
import { useGoBack } from '@/ui/useGoBack'

const TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income', tone: 'gain' },
  { value: 'transfer', label: 'Transfer' },
] as const

const toLocalInput = (ts: number) => format(ts, "yyyy-MM-dd'T'HH:mm")

const TYPE_VALUES = new Set<string>(TYPES.map((t) => t.value))

export function TransactionEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  // `null` while loading, so the form mounts once with the stored values.
  const existing = useLiveQuery(() => (id ? db.transactions.get(id) : undefined), [id], null)
  if (id && !existing) return null
  const requested = params.get('type') ?? ''
  const initialType = TYPE_VALUES.has(requested) ? (requested as TransactionType) : 'expense'
  return <EditorBody key={id ?? 'new'} id={id} existing={existing ?? undefined} initialType={initialType} />
}

function EditorBody({ id, existing, initialType }: { id: string | undefined; existing: Transaction | undefined; initialType: TransactionType }) {
  const goBack = useGoBack()
  const { baseCurrency } = useSettings()
  const accounts = useAccounts()
  const categories = useCategories()

  const [type, setType] = useState<TransactionType>(existing?.type ?? initialType)
  const [amount, setAmount] = useState(existing?.amount ?? 0)
  const [step, setStep] = useState<'amount' | 'details'>(id ? 'details' : 'amount')
  const [categoryId, setCategoryId] = useState(existing?.categoryId)
  const [accountId, setAccountId] = useState(existing?.accountId)
  const [toAccountId, setToAccountId] = useState(existing?.toAccountId)
  const [date, setDate] = useState(() => toLocalInput(existing?.date ?? Date.now()))
  const [payee, setPayee] = useState(existing?.payee ?? '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [error, setError] = useState<string>()

  const account = accountId ?? accounts[0]?.id
  const visibleCategories = categories.filter((c) => !c.archived && c.kind === type)

  async function save() {
    setError(undefined)
    if (!account) return setError('Create an account first.')
    if (type !== 'transfer' && !categoryId) return setError('Pick a category.')
    const data = {
      type,
      amount,
      accountId: account,
      date: new Date(date).getTime(),
      ...(type === 'transfer' ? { toAccountId } : { categoryId }),
      ...(payee.trim() ? { payee: payee.trim() } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    }
    try {
      if (id) await updateTransaction(id, { ...data, source: existing?.source ?? 'manual' })
      else await addTransaction({ ...data, source: 'manual' })
      goBack()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function remove() {
    if (!id || !confirm('Delete this transaction?')) return
    await deleteTransaction(id)
    goBack()
  }

  const typeLabel = TYPES.find((t) => t.value === type)!.label.toLowerCase()

  return (
    <Screen
      back
      title={id ? 'Edit transaction' : `New ${typeLabel}`}
      action={
        id ? (
          <IconButton label="Delete transaction" onClick={remove}>
            <Trash2 className="size-5" />
          </IconButton>
        ) : undefined
      }
    >
      <Segmented label="Transaction type" value={type} options={TYPES} onChange={(t) => { setType(t); setCategoryId(undefined) }} />

      <button type="button" onClick={() => setStep('amount')} className="my-6 block w-full text-center" aria-label="Edit amount">
        <BigAmount minor={amount} currency={baseCurrency} className="text-[56px]" muted="text-muted/60" />
      </button>

      {step === 'amount' ? (
        <>
          <Keypad value={amount} onChange={setAmount} currency={baseCurrency} />
          <Button variant={type === 'income' ? 'gain' : 'accent'} className="mt-8 w-full" disabled={amount <= 0} onClick={() => setStep('details')}>
            Continue with {formatMoney(amount, baseCurrency)}
          </Button>
        </>
      ) : (
        <div className="space-y-5">
          {type !== 'transfer' && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-muted">Category</legend>
              <div className="grid grid-cols-4 gap-2">
                {visibleCategories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryId(c.id)}
                    aria-pressed={categoryId === c.id}
                    className={clsx(
                      'flex flex-col items-center gap-1.5 rounded-tile p-2 text-center text-[11px] leading-tight font-medium',
                      categoryId === c.id ? 'bg-ink text-white' : 'bg-surface',
                    )}
                  >
                    <span className="grid size-9 place-items-center rounded-full text-ink" style={{ backgroundColor: categoryFill(c) }}>
                      <CategoryIcon name={c.icon} className="size-[18px]" />
                    </span>
                    <span className="line-clamp-2">{c.name}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <Field label={type === 'transfer' ? 'From account' : 'Account'}>
            <select className={inputClass} value={account ?? ''} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>

          {type === 'transfer' && (
            <Field label="To account">
              <select className={inputClass} value={toAccountId ?? ''} onChange={(e) => setToAccountId(e.target.value)}>
                <option value="" disabled>Choose an account</option>
                {accounts.filter((a) => a.id !== account).map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Field>
          )}

          <Field label="Date">
            <input type="datetime-local" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {type !== 'transfer' && (
            <Field label={type === 'income' ? 'From' : 'Paid to'}>
              <input className={inputClass} value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Optional" />
            </Field>
          )}
          <Field label="Note">
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
          </Field>

          {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
          <Button variant={type === 'income' ? 'gain' : 'accent'} className="w-full" onClick={save} disabled={amount <= 0}>
            {id ? 'Save changes' : `Save ${typeLabel}`}
          </Button>
        </div>
      )}
    </Screen>
  )
}

