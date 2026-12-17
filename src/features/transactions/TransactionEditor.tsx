import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { db } from '@/db/db'
import { useAccounts, useTransactions } from '@/db/hooks'
import { addTransaction, deleteTransaction, unlinkDebtPayment, updateTransaction } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { overdrawAfter } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { canAssign, formatRange } from '@/domain/tempBudgets'
import type { Transaction, TransactionType } from '@/domain/types'
import { DateField } from '@/ui/DateField'
import { Keypad } from '@/ui/Keypad'
import { CategoryPicker } from './CategoryPicker'
import { BigAmount, Button, Field, IconButton, inputClass, Screen, Segmented } from '@/ui/primitives'
import { FormSummary } from '@/ui/form'
import { useGoBack } from '@/ui/useGoBack'
import { oldestAccount } from '@/domain/accounts'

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
  const txs = useTransactions()

  const [type, setType] = useState<TransactionType>(existing?.type ?? initialType)
  const [amount, setAmount] = useState(existing?.amount ?? 0)
  const [step, setStep] = useState<'amount' | 'details'>(id ? 'details' : 'amount')
  const [categoryId, setCategoryId] = useState(existing?.categoryId)
  const [accountId, setAccountId] = useState(existing?.accountId)
  const [toAccountId, setToAccountId] = useState(existing?.toAccountId)
  const [date, setDate] = useState(() => toLocalInput(existing?.date ?? Date.now()))
  const [payee, setPayee] = useState(existing?.payee ?? '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [tempBudgetId, setTempBudgetId] = useState(existing?.tempBudgetId)
  const [error, setError] = useState<string>()

  const account = accountId ?? oldestAccount(accounts)?.id
  const tempBudgets = useLiveQuery(() => db.tempBudgets.toArray(), [])
  const debtId = existing?.debtId
  const debt = useLiveQuery(() => (debtId ? db.debts.get(debtId) : undefined), [debtId])
  const [openedAt] = useState(() => Date.now())
  // Budgets this expense can go in: running and covering its date. Its current link always stays listed.
  const budgetOptions = useMemo(() => {
    const at = new Date(date).getTime()
    return (tempBudgets ?? [])
      .filter((b) => b.id === existing?.tempBudgetId || canAssign(b, at, openedAt))
      .sort((a, b) => a.startDate - b.startDate)
  }, [tempBudgets, date, existing?.tempBudgetId, openedAt])

  const draft = useMemo(() => ({
    type,
    amount,
    accountId: account,
    date: new Date(date).getTime(),
    toAccountId: type === 'transfer' ? toAccountId : undefined,
    categoryId: type === 'transfer' ? undefined : categoryId,
    tempBudgetId: type === 'expense' ? tempBudgetId : undefined,
    payee: (type !== 'transfer' && payee.trim()) || undefined,
    note: note.trim() || undefined,
  }), [type, amount, account, date, toAccountId, categoryId, tempBudgetId, payee, note])
  const draftKey = JSON.stringify(draft)
  const savedKey = useRef(draftKey)
  // Cash, a bank or a wallet can't really go below zero: say so, and save anyway.
  const overdraw = useMemo(
    () => (account ? overdrawAfter(accounts, txs, { type, amount, accountId: account, toAccountId: draft.toAccountId }, id) : undefined),
    [accounts, txs, type, amount, account, draft.toAccountId, id],
  )
  const complete = amount > 0 && !!account && (type === 'transfer' ? !!toAccountId : !!categoryId)

  // An existing transaction saves itself on every complete change; the amount waits for the keypad to close.
  useEffect(() => {
    if (!id || step === 'amount' || !complete || draftKey === savedKey.current) return
    savedKey.current = draftKey
    updateTransaction(id, draft).then(
      () => setError(undefined),
      (e) => setError(e instanceof Error ? e.message : String(e)),
    )
  }, [id, step, complete, draft, draftKey])

  async function save() {
    setError(undefined)
    if (!account) return setError('Create an account first.')
    if (type !== 'transfer' && !categoryId) return setError('Pick a category.')
    try {
      await addTransaction({ ...draft, accountId: account, source: 'manual' })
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
      <Segmented label="Transaction type" value={type} options={TYPES} onChange={(t) => { setType(t); setCategoryId(undefined); setTempBudgetId(undefined) }} />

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
            <CategoryPicker kind={type} value={categoryId} onChange={setCategoryId} />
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
            <DateField withTime value={date} onChange={(v) => v && setDate(v)} />
          </Field>
          {type === 'expense' && (budgetOptions.length > 0 || tempBudgetId) && (
            <Field label="Temporary budget" hint="Optional. Only budgets running on this date are listed.">
              <select className={inputClass} value={tempBudgetId ?? ''} onChange={(e) => setTempBudgetId(e.target.value || undefined)}>
                <option value="">None</option>
                {budgetOptions.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({formatRange(b)})</option>
                ))}
                {tempBudgetId && !budgetOptions.some((b) => b.id === tempBudgetId) && <option value={tempBudgetId}>Removed budget</option>}
              </select>
            </Field>
          )}
          {type !== 'transfer' && (
            <Field label={type === 'income' ? 'From' : 'Paid to'}>
              <input className={inputClass} value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Optional" />
            </Field>
          )}
          <Field label="Note">
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
          </Field>

          {debt && id && (
            <div className="flex items-center justify-between gap-3 rounded-tile bg-surface px-4 py-3">
              <p className="min-w-0 text-sm">Counts as a payment to <span className="font-semibold">{debt.lender}</span></p>
              <button type="button" className="shrink-0 rounded-full bg-chip px-4 py-2 text-sm font-semibold" onClick={() => unlinkDebtPayment(id)}>
                Unlink
              </button>
            </div>
          )}

          {overdraw && (
            <output className="block">
              <FormSummary tone="loss">
                {overdraw.account.name} {id ? 'is now at' : 'would go to'} {formatMoney(overdraw.balance, overdraw.account.currency)}. An income or a transfer in may be missing.
              </FormSummary>
            </output>
          )}
          {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
          {!id && (
            <Button variant={type === 'income' ? 'gain' : 'accent'} className="w-full" onClick={save} disabled={amount <= 0}>
              {overdraw ? 'Save anyway' : `Save ${typeLabel}`}
            </Button>
          )}
        </div>
      )}
    </Screen>
  )
}

