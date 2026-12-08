import { Bell, ChevronLeft, ChevronRight, Coins, CreditCard, Download, Eye, EyeOff, FileSpreadsheet, KeyRound, Mail, Repeat, Sparkles, Tags, Pencil, Upload, WalletCards, Wand2, Zap, type LucideIcon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { format } from 'date-fns'
import { Link } from 'react-router'
import { DATE_TIME_FORMAT } from '@/ui/DateField'
import { exportBackupFile, parseBackup, restoreBackup } from '@/db/backup'
import { useAccounts } from '@/db/hooks'
import { setSetting, useSettings } from '@/db/settings'
import { requestNotificationPermission } from '@/ui/notify'
import { IconButton, inputClass } from '@/ui/primitives'
import { useGoBack } from '@/ui/useGoBack'
import { fallbackAccount } from '@/features/capture/autoDecision'
import { NotificationCaptureSettings } from '@/features/capture/NotificationCaptureSettings'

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

/** A section: small uppercase heading outside a card of edge-to-edge rows. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 px-1 text-xs font-bold tracking-[0.12em] text-muted uppercase">{title}</h2>
      <div className="rounded-card bg-surface">{children}</div>
    </section>
  )
}

const rowClass = 'flex min-h-14 w-full items-center gap-3 border-b border-line px-4 py-2.5 text-left font-medium first:rounded-t-card last:rounded-b-card last:border-b-0'

function Tile({ Icon, tone = 'bg-chip' }: { Icon: LucideIcon; tone?: string }) {
  return (
    <span className={`grid size-9 shrink-0 place-items-center rounded-xl text-ink ${tone}`}>
      <Icon className="size-[18px]" aria-hidden strokeWidth={2.25} />
    </span>
  )
}

/** One setting: icon and label on the left, its control on the right. `wide` gives the control more of the row. */
function Row({ Icon, tone, label, hint, htmlFor, wide, children }: { Icon: LucideIcon; tone?: string; label: string; hint?: string; htmlFor: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={rowClass}>
      <Tile Icon={Icon} tone={tone} />
      <label htmlFor={htmlFor} className="min-w-0 flex-1">
        {label}
        {hint && <span className="block text-xs font-normal text-muted">{hint}</span>}
      </label>
      <div className={wide ? 'w-[48%] shrink-0' : 'shrink-0'}>{children}</div>
    </div>
  )
}

/** A row that does something when tapped. */
function ActionRow({ Icon, tone, label, to, onClick }: { Icon: LucideIcon; tone?: string; label: string } & ({ to: string; onClick?: undefined } | { to?: undefined; onClick: () => void })) {
  const body = (
    <>
      <Tile Icon={Icon} tone={tone} />
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-5 text-muted" aria-hidden />
    </>
  )
  const cls = `${rowClass} focus-visible:outline-2 focus-visible:outline-ink active:bg-chip`
  return to !== undefined ? <Link to={to} className={cls}>{body}</Link> : <button type="button" onClick={onClick} className={cls}>{body}</button>
}

function Switch({ id, checked, onChange }: { id: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <input
      id={id}
      type="checkbox"
      role="switch"
      aria-checked={checked}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="relative block h-7 w-12 cursor-pointer appearance-none rounded-full bg-muted/30 transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-surface before:shadow-sm before:transition-transform checked:bg-gain checked:before:translate-x-5"
    />
  )
}

const inlineControl = 'w-full bg-transparent py-2 text-right text-[15px] text-muted outline-none focus:text-ink'
const inlineSelect = `${inlineControl} cursor-pointer truncate [text-align-last:right]`

export function SettingsPage() {
  const s = useSettings()
  const goBack = useGoBack()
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
  async function toggleCardReminders(on: boolean) {
    setNotifyMsg(undefined)
    if (on && !(await requestNotificationPermission())) {
      setNotifyMsg('Notifications are blocked for Dime Box. Allow them in your phone settings, then try again.')
      return setSetting('cardReminders', false)
    }
    await setSetting('cardReminders', on)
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

  const initial = (s.displayName || 'D').slice(0, 1).toUpperCase()

  return (
    <div className="px-5 pt-6 pb-8">
      <header className="flex items-center gap-3">
        <IconButton label="Go back" onClick={() => goBack()} className="size-11">
          <ChevronLeft className="size-5" />
        </IconButton>
        <h1 className="flex-1 text-center text-lg font-semibold">Settings</h1>
        <span className="size-11" aria-hidden />
      </header>
      {/* The profile on the lead colour, as a card like the balance on Home. */}
      <div className="mt-4 flex items-center gap-4 rounded-card bg-gain-soft p-5">
        <span className="grid size-16 shrink-0 place-items-center rounded-full bg-surface text-2xl font-bold" aria-hidden>
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 border-b border-ink/20 focus-within:border-ink">
            <input
              id="set-name"
              aria-label="Name"
              className="w-full min-w-0 bg-transparent py-0.5 text-xl font-bold tracking-tight outline-none placeholder:text-ink/45"
              value={s.displayName}
              onChange={(e) => setSetting('displayName', e.target.value)}
              placeholder="Add your name"
              autoComplete="name"
            />
            <Pencil className="size-4 shrink-0 text-ink/60" aria-hidden />
          </div>
          <p className="mt-1 text-sm text-ink/70">{s.baseCurrency} · data stays on this phone</p>
        </div>
      </div>

      <div className="mt-6 space-y-6">
        <Group title="Profile">
          <Row Icon={Coins} tone="bg-gain-tint" label="Currency" htmlFor="set-currency">
            <select id="set-currency" className={inlineSelect} value={s.baseCurrency} onChange={(e) => setSetting('baseCurrency', e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Row>
        </Group>

        <Group title="Manage">
          {SHORTCUTS.map(({ to, label, Icon, tile }) => (
            <ActionRow key={to} to={to} label={label} Icon={Icon} tone={tile} />
          ))}
        </Group>

        <div>
          <Group title="Budget alerts">
            <Row Icon={Bell} tone="bg-accent-soft" label="Notify me on this phone" htmlFor="set-notify">
              <Switch id="set-notify" checked={s.budgetNotifications} onChange={(on) => void toggleBudgetNotifications(on)} />
            </Row>
          </Group>
          <p className="mt-2 px-1 text-sm text-muted">The app always shows an alert at 80% and when a budget goes over. This also sends a phone notification.</p>
          <div className="mt-4">
            <Group title="Credit cards">
              <Row Icon={CreditCard} tone="bg-accent-soft" label="Remind me to pay" htmlFor="set-card-reminders">
                <Switch id="set-card-reminders" checked={s.cardReminders} onChange={(on) => void toggleCardReminders(on)} />
              </Row>
            </Group>
            <p className="mt-2 px-1 text-sm text-muted">In the Android app: a notification when a card's statement closes, 3 days before it is due and on the due date. Home always shows cards that are due soon.</p>
          </div>
          {notifyMsg && <p role="alert" className="mt-1 px-1 text-sm font-medium text-loss">{notifyMsg}</p>}
        </div>

        <div>
          <Group title="AI">
            <div className="border-b border-line px-4 py-3.5">
              <label htmlFor="set-key" className="flex items-center gap-3 font-medium">
                <Tile Icon={KeyRound} tone="bg-gain-tint" />
                Anthropic API key
              </label>
              <div className="relative mt-2.5">
                <input
                  id="set-key"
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
            </div>
            <Row Icon={Sparkles} tone="bg-gain-tint" label="Model" htmlFor="set-model" wide>
              <select id="set-model" className={inlineSelect} value={s.aiModel} onChange={(e) => setSetting('aiModel', e.target.value)}>
                {MODELS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </Row>
            <Row Icon={Wand2} tone="bg-gain-tint" label="Classify new captures automatically" htmlFor="set-classify">
              <Switch id="set-classify" checked={s.aiAutoClassify} onChange={(on) => setSetting('aiAutoClassify', on)} />
            </Row>
            <Row Icon={Zap} tone="bg-gain-tint" label="Save captured transactions automatically" hint="When Claude is confident. Unclear ones wait in the inbox, and you can undo for 7 days." htmlFor="set-autosave">
              <Switch id="set-autosave" checked={s.autoSaveCaptures} onChange={(on) => setSetting('autoSaveCaptures', on)} />
            </Row>
            <Row Icon={WalletCards} tone="bg-gain-tint" label="Default account for captures" hint="Used when the message doesn't say which card or account was used." htmlFor="set-account" wide>
              <select id="set-account" className={inlineSelect} value={s.captureAccountId} onChange={(e) => setSetting('captureAccountId', e.target.value)}>
                <option value="">Automatic: {fallbackAccount(accounts)?.name ?? 'none'}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Row>
          </Group>
          <p className="mt-2 px-1 text-sm text-muted">The key is stored only on this phone and never included in backups. Captured text and your category names are sent to Claude to classify them.</p>
        </div>

        <div>
          <Group title="E-mail capture">
            <ActionRow Icon={Mail} tone="bg-gain-tint" label="Bank e-mails" to="/settings/email" />
          </Group>
          <p className="mt-2 px-1 text-sm text-muted">Record movements from the e-mails your banks send you. Works with several Gmail accounts.</p>
        </div>

        <NotificationCaptureSettings />

        <div>
          <Group title="Backup">
            <ActionRow Icon={Download} tone="bg-gain-soft" label="Export backup" onClick={() => void exportBackupFile()} />
            <ActionRow Icon={Upload} label="Restore a backup" onClick={() => fileRef.current?.click()} />
            <ActionRow Icon={FileSpreadsheet} label="Import from CSV" to="/settings/import" />
          </Group>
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
          {status && <output className="mt-2 block px-1 text-sm font-medium">{status}</output>}
          <p className="mt-2 px-1 text-sm text-muted">
            Your data lives only on this phone. Export a backup to keep it safe or to move it to another phone, then restore it there.
          </p>
        </div>
      </div>
    </div>
  )
}
