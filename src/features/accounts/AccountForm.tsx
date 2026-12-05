import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useAccounts } from '@/db/hooks'
import { db } from '@/db/db'
import { deleteAccount, saveAccount } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { amountInput, parseAmount } from '@/domain/money'
import type { Account, AccountKind } from '@/domain/types'
import { Button, Field, inputClass, Screen } from '@/ui/primitives'
import { AmountField, FormActions, FormCard, FormError, FormGroup } from '@/ui/form'
import { ACCOUNT_KINDS } from './accountKinds'
import { useGoBack } from '@/ui/useGoBack'

export function AccountForm() {
  const { id } = useParams()
  // `null` while loading, so the form mounts once with the stored values.
  const existing = useLiveQuery(() => (id ? db.accounts.get(id) : undefined), [id], null)
  if (id && !existing) return null
  return <AccountFormBody key={id ?? 'new'} id={id} existing={existing ?? undefined} />
}

function AccountFormBody({ id, existing }: { id: string | undefined; existing: Account | undefined }) {
  const goBack = useGoBack()
  const { baseCurrency } = useSettings()
  const [name, setName] = useState(existing?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(existing?.kind ?? 'bank')
  const [initial, setInitial] = useState(amountInput(existing?.initialBalance))
  const [mask, setMask] = useState(existing?.mask ?? '')
  const [archived, setArchived] = useState(existing?.archived ?? false)
  const [error, setError] = useState<string>()

  async function submit() {
    // Empty means it starts at zero.
    const initialBalance = initial.trim() ? parseAmount(initial) : 0
    if (!name.trim()) return setError('Give the account a name.')
    if (initialBalance === null) return setError('Starting balance is not a number.')
    await saveAccount({
      ...(id ? { id } : {}),
      name: name.trim(),
      kind,
      currency: existing?.currency ?? baseCurrency,
      initialBalance,
      ...(mask.trim() ? { mask: mask.trim().slice(-4) } : {}),
      archived,
    })
    goBack()
  }

  return (
    <Screen back title={id ? 'Edit account' : 'New account'}>
      <div className="space-y-5">
        <FormCard>
          <AmountField label="Balance when you start" value={initial} onChange={setInitial} currency={existing?.currency ?? baseCurrency} allowNegative />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name">
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="BCP Savings" autoComplete="off" />
            </Field>
            <Field label="Type">
              <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
                {ACCOUNT_KINDS.map((k) => (
                  <option key={k.value} value={k.value}>{k.label}</option>
                ))}
              </select>
            </Field>
          </div>
          <p className="-mt-2 text-xs text-muted">What it held before you started tracking it. Use a minus sign for card debt.</p>

          <FormGroup title="More">
            <Field label="Last 4 digits (optional)" hint="Helps match bank notifications to this account.">
              <input className={inputClass} inputMode="numeric" maxLength={4} value={mask} onChange={(e) => setMask(e.target.value.replace(/\D/g, ''))} placeholder="1234" />
            </Field>
            {id && (
              <label className="flex items-center justify-between gap-3 font-medium">
                <span>
                  Archive
                  <span className="block text-xs font-normal text-muted">Hidden from lists, history kept</span>
                </span>
                <input type="checkbox" className="size-5 shrink-0 accent-ink" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
              </label>
            )}
          </FormGroup>

          <FormError message={error} />
          <FormActions onCancel={goBack} submitLabel={id ? 'Save' : 'Add account'} onSubmit={submit} ready={name.trim() !== ''} />
        </FormCard>
        {existing && <DeleteAccount account={existing} />}
      </div>
    </Screen>
  )
}

function DeleteAccount({ account }: { account: Account }) {
  const navigate = useNavigate()
  const others = useAccounts(true).filter((a) => a.id !== account.id)
  const count = useLiveQuery(
    () => db.transactions.where('accountId').equals(account.id).or('toAccountId').equals(account.id).count(),
    [account.id],
  )
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'move' | 'delete'>('move')
  const [target, setTarget] = useState('')
  const [error, setError] = useState<string>()
  const moveTo = target || others.find((a) => !a.archived)?.id || others[0]?.id || ''

  if (!open) {
    return (
      <Button variant="danger" className="w-full" onClick={() => setOpen(true)}>
        Delete account
      </Button>
    )
  }

  async function remove() {
    setError(undefined)
    try {
      await deleteAccount(account.id, mode === 'move' && count ? { kind: 'move', toAccountId: moveTo } : { kind: 'delete' })
      navigate('/accounts', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the account.')
    }
  }

  return (
    <section className="space-y-4 rounded-card border border-loss/30 bg-surface p-5" aria-label="Delete account">
      <h2 className="text-lg font-semibold">Delete {account.name}?</h2>
      {others.length === 0 ? (
        <p className="text-sm text-muted">This is your only account. Add another one before deleting it.</p>
      ) : count ? (
        <>
          <p className="text-sm text-muted">
            It has {count} {count === 1 ? 'transaction' : 'transactions'}. What should happen to {count === 1 ? 'it' : 'them'}?
          </p>
          <label className="flex items-start gap-3 text-[15px]">
            <input type="radio" name="delete-mode" className="mt-1 size-5 accent-ink" checked={mode === 'move'} onChange={() => setMode('move')} />
            <span className="flex-1">
              Move them to another account
              {mode === 'move' && (
                <select className={`${inputClass} mt-2`} value={moveTo} onChange={(e) => setTarget(e.target.value)} aria-label="Move transactions to">
                  {others.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}{a.archived ? ' (archived)' : ''}</option>
                  ))}
                </select>
              )}
            </span>
          </label>
          <label className="flex items-start gap-3 text-[15px]">
            <input type="radio" name="delete-mode" className="mt-1 size-5 accent-ink" checked={mode === 'delete'} onChange={() => setMode('delete')} />
            <span>
              Delete them too
              <span className="block text-xs text-muted">Balances and reports will no longer include them. This can't be undone.</span>
            </span>
          </label>
        </>
      ) : (
        <p className="text-sm text-muted">It has no transactions.</p>
      )}
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        <Button variant="danger" onClick={remove} disabled={others.length === 0 || count === undefined}>
          Delete
        </Button>
      </div>
    </section>
  )
}
