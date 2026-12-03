import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useParams } from 'react-router'
import { db } from '@/db/db'
import { saveAccount } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { parseAmount } from '@/domain/money'
import type { Account, AccountKind } from '@/domain/types'
import { Button, Field, inputClass, Screen } from '@/ui/primitives'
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
  const [initial, setInitial] = useState(existing ? (existing.initialBalance / 100).toFixed(2) : '0')
  const [mask, setMask] = useState(existing?.mask ?? '')
  const [archived, setArchived] = useState(existing?.archived ?? false)
  const [error, setError] = useState<string>()

  async function submit() {
    const initialBalance = parseAmount(initial)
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
        <Field label="Name">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. BCP Savings" />
        </Field>
        <Field label="Type">
          <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
            {ACCOUNT_KINDS.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Starting balance" hint="What the account held before you started tracking it. Use a minus sign for card debt.">
          <input className={inputClass} inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} />
        </Field>
        <Field label="Last 4 digits" hint="Optional. Helps the AI match bank notifications to this account.">
          <input className={inputClass} inputMode="numeric" maxLength={4} value={mask} onChange={(e) => setMask(e.target.value.replace(/\D/g, ''))} />
        </Field>
        {id && (
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" className="size-5 accent-ink" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
            Archive (hide from lists, keep history)
          </label>
        )}
        {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
        <Button variant="gain" className="w-full" onClick={submit}>
          {id ? 'Save changes' : 'Add account'}
        </Button>
      </div>
    </Screen>
  )
}
