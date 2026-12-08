import { clsx } from 'clsx'
import { format } from 'date-fns'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useAccounts } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { formatMoney } from '@/domain/money'
import type { CaptureItem } from '@/domain/types'
import { Button, Field, inputClass } from '@/ui/primitives'
import { fallbackAccount } from './autoDecision'
import { assignAccount, reviewOneByOne } from './pipeline'

/** Asks once which account the movements read from an image belong to, before they are saved. */
export function AccountPrompt({ items }: { items: CaptureItem[] }) {
  const settings = useSettings()
  const accounts = useAccounts()
  const [picked, setPicked] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const find = (id: string) => accounts.find((a) => a.id === id)
  const accountId = (find(picked) ?? find(settings.captureAccountId) ?? fallbackAccount(accounts))?.id ?? ''
  const ids = items.map((c) => c.id)
  const one = items.length === 1

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(undefined)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save these movements.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Choose an account" className="rounded-card bg-surface p-5">
      <h3 className="text-lg font-semibold">{one ? 'Which account is this from?' : `Which account are these ${items.length} from?`}</h3>
      <p className="mt-1 text-sm text-muted">The image doesn't say. Nothing here is saved until you choose.</p>
      <ul className="mt-3 max-h-64 divide-y divide-line overflow-y-auto">
        {items.map((c) => {
          const s = c.suggestion
          if (!s) return null
          return (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{s.payee ?? c.text}</p>
                <p className="text-xs text-muted">{format(s.date ?? c.receivedAt, 'MMM d')}</p>
              </div>
              <span className={clsx('font-bold tabular-nums', s.type === 'income' && 'text-gain')}>
                {formatMoney(s.type === 'expense' ? -s.amount : s.amount, settings.baseCurrency, { sign: s.type === 'income' })}
              </span>
            </li>
          )
        })}
      </ul>
      <div className="mt-3">
        <Field label="Account">
          <select className={inputClass} value={accountId} onChange={(e) => setPicked(e.target.value)} disabled={busy}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Field>
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-medium text-loss">{error}</p>}
      <Button variant="gain" className="mt-4 w-full" disabled={busy || !accountId} onClick={() => void run(() => assignAccount(ids, accountId))}>
        {busy && <Loader2 className="size-5 animate-spin" />} {settings.autoSaveCaptures ? `Save ${one ? 'it' : `all ${items.length}`}` : 'Use this account'}
      </Button>
      <button type="button" disabled={busy} onClick={() => void run(() => reviewOneByOne(ids))} className="mt-2 h-11 w-full text-sm font-semibold text-muted">
        Review one by one
      </button>
    </section>
  )
}
