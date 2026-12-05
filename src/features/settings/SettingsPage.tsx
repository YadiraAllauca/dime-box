import { ChevronRight, Download, Eye, EyeOff, Repeat, Tags, Upload, type LucideIcon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { format } from 'date-fns'
import { Link } from 'react-router'
import { DATE_TIME_FORMAT } from '@/ui/DateField'
import { exportBackupFile, parseBackup, restoreBackup } from '@/db/backup'
import { useAccounts } from '@/db/hooks'
import { setSetting, useSettings } from '@/db/settings'
import { requestNotificationPermission } from '@/features/budgets/notify'
import { Button, Card, Field, inputClass, Screen } from '@/ui/primitives'
import { fallbackAccount } from '@/features/capture/autoDecision'

const MODELS = [
  { value: 'claude-opus-5-5', label: 'Claude Opus 5.5 (best accuracy)' },
  { value: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (balanced)' },
  { value: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (cheapest, fastest)' },
]

const CURRENCIES = ['USD', 'EUR', 'PEN', 'MXN', 'COP', 'ARS', 'CLP', 'BRL', 'GBP']

/** Only what has no other way in: Inbox is on Home, Loans and Debts are in Wallet. */
const SHORTCUTS: ReadonlyArray<{ to: string; label: string; Icon: LucideIcon; tile: string }> = [
  { to: '/categories', label: 'Categories', Icon: Tags, tile: 'bg-gain-soft' },
  { to: '/recurring', label: 'Recurring', Icon: Repeat, tile: 'bg-accent-soft' },
]

/** A section: small muted heading outside the card. `list` drops the padding for edge-to-edge rows. */
function Group({ title, children, list, className }: { title: string; children: ReactNode; list?: boolean; className?: string }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 px-1 text-sm font-semibold text-muted">{title}</h2>
      {list ? <div className="rounded-card bg-surface">{children}</div> : <Card className={className ?? 'space-y-4'}>{children}</Card>}
    </section>
  )
}

/** One-line setting: label on the left, its control on the right. */
function Row({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-3 border-b border-line px-5 last:border-b-0">
      <label htmlFor={htmlFor} className="shrink-0 font-medium">{label}</label>
      <div className="min-w-0 flex-1 text-right">{children}</div>
    </div>
  )
}

const inlineControl = 'w-full bg-transparent py-3 text-right text-[15px] text-muted outline-none focus:text-ink'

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
      if (!confirm(`Replace all data on this phone with the backup from ${format(backup.exportedAt, DATE_TIME_FORMAT)} (${count} transactions)?`)) return
      await restoreBackup(backup)
      setStatus(`Backup restored: ${count} transactions.`)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <Screen back title="Settings">
      <div className="space-y-6">
        <section aria-label="Shortcuts">
          <div className="rounded-card bg-surface">
            {SHORTCUTS.map(({ to, label, Icon, tile }) => (
              <Link key={to} to={to} className="flex items-center gap-3 border-b border-line px-4 py-3 font-medium first:rounded-t-card last:rounded-b-card last:border-b-0 focus-visible:outline-2 focus-visible:outline-ink">
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl text-ink ${tile}`}>
                  <Icon className="size-[18px]" aria-hidden strokeWidth={2.25} />
                </span>
                <span className="flex-1">{label}</span>
                <ChevronRight className="size-5 text-muted" aria-hidden />
              </Link>
            ))}
          </div>
        </section>

        <Group title="Profile" list>
          <Row label="Name" htmlFor="set-name">
            <input id="set-name" className={inlineControl} value={s.displayName} onChange={(e) => setSetting('displayName', e.target.value)} placeholder="Add your name" />
          </Row>
          <Row label="Currency" htmlFor="set-currency">
            <select id="set-currency" className={`${inlineControl} cursor-pointer [text-align-last:right]`} value={s.baseCurrency} onChange={(e) => setSetting('baseCurrency', e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Row>
        </Group>

        <Group title="Budget alerts" className="space-y-2">
          <label className="flex items-center justify-between gap-3 font-medium">
            Notify me on this phone
            <input
              type="checkbox"
              className="size-5 accent-ink"
              checked={s.budgetNotifications}
              onChange={(e) => void toggleBudgetNotifications(e.target.checked)}
            />
          </label>
          <p className="text-sm text-muted">The app always shows an alert at 80% and when a budget goes over. This also sends a phone notification.</p>
          {notifyMsg && <p role="alert" className="text-sm font-medium text-loss">{notifyMsg}</p>}
        </Group>

        <Group title="AI">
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
              <option value="">Automatic: {fallbackAccount(accounts)?.name ?? 'none'}</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>
        </Group>

        <Group title="Backup" className="space-y-3">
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
          <Link to="/settings/import" className="flex items-center justify-between rounded-tile bg-chip px-4 py-3 text-sm font-semibold">
            Import from CSV
            <ChevronRight className="size-5" />
          </Link>
        </Group>
      </div>
    </Screen>
  )
}
