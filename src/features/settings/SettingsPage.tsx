import { ChevronRight, Download, Eye, EyeOff, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { exportBackupFile, parseBackup, restoreBackup } from '@/db/backup'
import { useAccounts } from '@/db/hooks'
import { setSetting, useSettings } from '@/db/settings'
import { requestNotificationPermission } from '@/features/budgets/notify'
import { Button, Card, Field, inputClass, Screen } from '@/ui/primitives'

const MODELS = [
  { value: 'claude-opus-5-5', label: 'Claude Opus 5.5 (best accuracy)' },
  { value: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (balanced)' },
  { value: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (cheapest, fastest)' },
]

const CURRENCIES = ['USD', 'EUR', 'PEN', 'MXN', 'COP', 'ARS', 'CLP', 'BRL', 'GBP']

export function SettingsPage() {
  const s = useSettings()
  const accounts = useAccounts()
  const [showKey, setShowKey] = useState(false)
  const [status, setStatus] = useState<string>()
  const [notifyMsg, setNotifyMsg] = useState<string>()

  async function toggleBudgetNotifications(on: boolean) {
    setNotifyMsg(undefined)
    if (on && !(await requestNotificationPermission())) {
      setNotifyMsg('Notifications are blocked for Dime Box. Allow them in your phone settings, then try again.')
      return setSetting('budgetNotifications', false)
    }
    await setSetting('budgetNotifications', on)
  }
  const fileRef = useRef<HTMLInputElement>(null)

  async function importFile(file: File) {
    setStatus(undefined)
    try {
      const backup = parseBackup(await file.text())
      const count = backup.data.transactions.length
      if (!confirm(`Replace all data on this phone with the backup from ${new Date(backup.exportedAt).toLocaleString()} (${count} transactions)?`)) return
      await restoreBackup(backup)
      setStatus(`Backup restored: ${count} transactions.`)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <Screen back title="Settings">
      <div className="space-y-4">
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">Profile</h2>
          <Field label="Your name">
            <input className={inputClass} value={s.displayName} onChange={(e) => setSetting('displayName', e.target.value)} />
          </Field>
          <Field label="Currency" hint="Used to display every amount.">
            <select className={inputClass} value={s.baseCurrency} onChange={(e) => setSetting('baseCurrency', e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">AI</h2>
          <Field
            label="Anthropic API key"
            hint="Stored only on this phone and never included in backups. Captured text and your category names are sent to Claude to classify them."
          >
            <div className="relative">
              <input
                className={`${inputClass} pr-12`}
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={s.anthropicApiKey}
                onChange={(e) => setSetting('anthropicApiKey', e.target.value.trim())}
                placeholder="sk-ant-..."
              />
              <button
                type="button"
                aria-label={showKey ? 'Hide key' : 'Show key'}
                onClick={() => setShowKey((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-muted"
              >
                {showKey ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </Field>
          <Field label="Model">
            <select className={inputClass} value={s.aiModel} onChange={(e) => setSetting('aiModel', e.target.value)}>
              {MODELS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" className="size-5 accent-ink" checked={s.aiAutoClassify} onChange={(e) => setSetting('aiAutoClassify', e.target.checked)} />
            Classify new captures automatically
          </label>
          <label className="flex items-start gap-3 text-[15px]">
            <input type="checkbox" className="mt-0.5 size-5 accent-ink" checked={s.autoSaveCaptures} onChange={(e) => setSetting('autoSaveCaptures', e.target.checked)} />
            <span>
              Save captured transactions automatically
              <span className="block text-xs text-muted">When Claude is confident. Unclear ones wait in the inbox, and you can undo for 7 days.</span>
            </span>
          </label>
          <Field label="Default account for captures" hint="Used when the message doesn't say which card or account was used.">
            <select className={inputClass} value={s.captureAccountId} onChange={(e) => setSetting('captureAccountId', e.target.value)}>
              <option value="">First account ({accounts[0]?.name ?? 'none'})</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">Budget alerts</h2>
          <p className="text-sm text-muted">
            The app always shows an alert when a budget reaches 80% and when it goes over. Turn this on to also get a phone notification.
          </p>
          <label className="flex items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              className="size-5 accent-ink"
              checked={s.budgetNotifications}
              onChange={(e) => void toggleBudgetNotifications(e.target.checked)}
            />
            Notify me on this phone
          </label>
          {notifyMsg && <p role="alert" className="text-sm font-medium text-loss">{notifyMsg}</p>}
        </Card>

        <MacroDroidCard />

        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">Backup</h2>
          <p className="text-sm text-muted">
            Your data lives only on this phone. Export a backup to keep it safe or to move it to another phone, then import it there.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="gain" onClick={() => exportBackupFile()}>
              <Download className="size-5" /> Export
            </Button>
            <Button variant="ghost" onClick={() => fileRef.current?.click()}>
              <Upload className="size-5" /> Import
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importFile(f)
              e.target.value = ''
            }}
          />
          {status && <output className="block text-sm font-medium">{status}</output>}
        </Card>

        <Card className="p-0">
          {[
            { to: '/categories', label: 'Categories' },
            { to: '/capture', label: 'Inbox' },
          ].map((l) => (
            <Link key={l.to} to={l.to} className="flex items-center justify-between border-b border-line px-5 py-4 font-medium last:border-b-0">
              {l.label}
              <ChevronRight className="size-5 text-muted" />
            </Link>
          ))}
        </Card>
      </div>
    </Screen>
  )
}

function MacroDroidCard() {
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/capture/batch#`
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">Capture from notifications</h2>
      <p className="text-sm text-muted">
        With the free MacroDroid app, bank notifications are collected in the background and sent here when you tap a button in your quick settings.
      </p>
      <div className="flex items-center gap-2 rounded-tile bg-chip p-3">
        <code className="min-w-0 flex-1 truncate text-sm">{url}</code>
        <button
          type="button"
          className="rounded-full bg-gain-soft px-3 py-1.5 text-sm font-semibold"
          onClick={async () => {
            await navigator.clipboard.writeText(url)
            setCopied(true)
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">How to set it up</summary>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-muted">
          <li>In MacroDroid, create a global text variable named <b>dimebox</b>.</li>
          <li>
            Macro 1 &quot;Collect&quot;: trigger <b>Notification received</b> (your bank and wallet apps). Action <b>Set variable</b> dimebox to
            {' '}<code>[v=dimebox][notification_title]: [notification] ~~~ </code>
          </li>
          <li>
            Macro 2 &quot;Send&quot;: trigger <b>Quick Settings tile</b> (or a home screen shortcut). Actions: <b>Open website</b>
            {' '}<code>{url}[v=dimebox]</code>, then <b>Set variable</b> dimebox to empty.
          </li>
          <li>Add the tile to your quick settings. Tap it whenever you want to record your payments.</li>
        </ol>
      </details>
    </Card>
  )
}
