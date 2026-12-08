import { format } from 'date-fns'
import { useState, type FormEvent } from 'react'
import { useSettings } from '@/db/settings'
import { DATE_TIME_FORMAT } from '@/ui/DateField'
import { Button, inputClass } from '@/ui/primitives'
import { connectEmail, disconnectEmail, syncEmails } from './email'

const pill = 'shrink-0 rounded-full bg-chip px-3 py-1.5 text-sm font-semibold disabled:opacity-40'
const row = 'flex min-h-14 w-full items-center gap-3 border-b border-line px-4 py-2.5 font-medium last:border-b-0'

/** Settings → E-mail capture: connect the user's Apps Script, see the last sync, disconnect. */
export function EmailCaptureSettings() {
  const s = useSettings()
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [result, setResult] = useState<string>()
  const connected = Boolean(s.emailScriptUrl && s.emailScriptKey)

  async function run(task: () => Promise<string | undefined>) {
    setBusy(true)
    setError(undefined)
    setResult(undefined)
    try {
      setResult(await task())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  function connect(e: FormEvent) {
    e.preventDefault()
    void run(async () => {
      await connectEmail({ url, key })
      setUrl('')
      setKey('')
      return 'Connected. New bank e-mails will be added when you open the app.'
    })
  }

  const sync = () =>
    run(async () => {
      const added = await syncEmails({ force: true })
      return added === 0 ? 'No new e-mails.' : `${added} new ${added === 1 ? 'e-mail' : 'e-mails'} added.`
    })

  const problem = error ?? (connected && s.emailSyncError ? s.emailSyncError : undefined)
  return (
    <section aria-label="E-mail capture">
      <h2 className="mb-2 px-1 text-xs font-bold tracking-[0.12em] text-muted uppercase">E-mail capture</h2>
      <div className="rounded-card bg-surface">
        {connected ? (
          <>
            <div className={row}>
              <span className="min-w-0 flex-1">
                Connected
                <span className="block text-xs font-normal text-muted">Last sync: {format(s.emailSyncedAt, DATE_TIME_FORMAT)}</span>
              </span>
              <button type="button" className={pill} disabled={busy} onClick={() => void sync()}>
                {busy ? 'Syncing…' : 'Sync now'}
              </button>
            </div>
            <div className={row}>
              <span className="min-w-0 flex-1">
                Stop reading e-mails
                <span className="block text-xs font-normal text-muted">Saved transactions stay.</span>
              </span>
              <button
                type="button"
                className={pill}
                onClick={() =>
                  void run(async () => {
                    await disconnectEmail()
                    return 'Disconnected.'
                  })
                }
              >
                Disconnect
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={connect} className="space-y-3 p-4">
            <label className="block text-sm font-medium">
              Script URL
              <input className={`${inputClass} mt-1.5`} type="url" inputMode="url" autoComplete="off" spellCheck={false} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" />
            </label>
            <label className="block text-sm font-medium">
              Script key
              <input className={`${inputClass} mt-1.5`} type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} />
            </label>
            <Button type="submit" className="w-full" disabled={busy || !url.trim() || !key.trim()}>
              {busy ? 'Connecting…' : 'Connect'}
            </Button>
          </form>
        )}
      </div>
      {problem && <p role="alert" className="mt-2 px-1 text-sm font-medium text-loss">{problem}</p>}
      {result && <output className="mt-2 block px-1 text-sm font-medium">{result}</output>}
      <p className="mt-2 px-1 text-sm text-muted">
        Reads your banks' payment e-mails through a small script in your own Google account. The URL and key stay on this phone and are never included in backups.
      </p>
    </section>
  )
}
