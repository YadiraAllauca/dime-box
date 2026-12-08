import { clsx } from 'clsx'
import { formatDistanceToNow } from 'date-fns'
import { Check, ChevronDown, ExternalLink, Info, Loader2, Mail, Plus, RefreshCw, Send, TriangleAlert, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useEmailBoxes } from '@/db/hooks'
import type { EmailBox } from '@/domain/types'
import { Button, Field, IconButton, inputClass, Screen } from '@/ui/primitives'
import { addEmailBox, addSender, connectEmailBox, disconnectEmailBox, removeEmailBox, removeSender, renameEmailBox, syncEmails } from './email'
import { CopyRow } from './CopyRow'
import { buildScript, KNOWN_SENDERS, MAX_EMAIL_BOXES, MAX_SENDERS, SCRIPT_MANIFEST, scriptFiles, SETUP_STEPS } from './emailScript'

const pill = 'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-40'
const message = (e: unknown) => (e instanceof Error ? e.message : String(e))
const isConnected = (box: EmailBox) => Boolean(box.url && box.key)

/** Settings → Bank e-mails: one envelope per Gmail account, each with its own senders, script and connection. */
export function EmailCapturePage() {
  const boxes = useEmailBoxes()
  const [help, setHelp] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [result, setResult] = useState<string>()

  // Past the limit (a double tap) nothing is added, and the screen already says why.
  const addBox = () => addEmailBox().catch(() => {})

  async function sync() {
    setSyncing(true)
    setResult(undefined)
    try {
      const { added, failed } = await syncEmails({ force: true })
      const found = added === 0 ? 'No new e-mails.' : `${added} new ${added === 1 ? 'e-mail' : 'e-mails'} added.`
      setResult(failed ? `${found} ${failed === 1 ? 'One account' : `${failed} accounts`} could not be read.` : found)
    } catch (e) {
      setResult(message(e))
    } finally {
      setSyncing(false)
    }
  }

  return (
    <Screen
      back
      title="Bank e-mails"
      action={
        <IconButton label="How it works" onClick={() => setHelp(true)}>
          <Info className="size-5" />
        </IconButton>
      }
    >
      {boxes?.length === 0 && (
        <section>
          <Envelope tone="pending" seal={<Mail className="size-5" aria-hidden />}>
            <h2 className="text-2xl font-bold tracking-tight text-balance">Your bank already writes it down</h2>
            <p className="mt-2 text-[15px] text-ink/75">Dime Box can read the e-mails your bank sends for each payment and record them for you.</p>
          </Envelope>
          <Button className="mt-3 w-full" onClick={() => void addBox()}>Add a Gmail account</Button>
          <Button variant="ghost" className="mt-2 w-full" onClick={() => setHelp(true)}>See how it works</Button>
        </section>
      )}

      {boxes && boxes.length > 0 && (
        <>
          {boxes.some(isConnected) && (
            <div className="mb-4 flex items-center gap-3">
              <p className="min-w-0 flex-1 text-sm text-muted" aria-live="polite">{result ?? 'New movements come in when you open the app.'}</p>
              <button type="button" className={`${pill} bg-surface`} disabled={syncing} onClick={() => void sync()}>
                <RefreshCw className={clsx('size-4', syncing && 'animate-spin')} aria-hidden /> {syncing ? 'Syncing' : 'Sync now'}
              </button>
            </div>
          )}
          <div className="space-y-5">
            {boxes.map((box) => <Mailbox key={box.id} box={box} />)}
          </div>
          {boxes.length < MAX_EMAIL_BOXES ? (
            <Button variant="ghost" className="mt-5 w-full" onClick={() => void addBox()}>
              <Plus className="size-5" aria-hidden /> Add a Gmail account
            </Button>
          ) : (
            <p className="mt-5 text-center text-sm text-muted">You have the maximum of {MAX_EMAIL_BOXES} Gmail accounts. Remove one to add another.</p>
          )}
        </>
      )}
      <HelpSheet open={help} onClose={() => setHelp(false)} />
    </Screen>
  )
}

/** The flap and its seal carry the state: lilac while something needs attention, green when it works. */
function Envelope({ tone, seal, children }: { tone: 'pending' | 'connected'; seal: ReactNode; children: ReactNode }) {
  const green = tone === 'connected'
  return (
    <div className={clsx('relative overflow-hidden rounded-card transition-colors duration-500', green ? 'bg-gain-soft' : 'bg-accent-soft')}>
      <svg viewBox="0 0 350 72" preserveAspectRatio="none" aria-hidden className="absolute inset-x-0 top-0 h-18 w-full">
        <path d="M0 0H350L187 66Q175 71 163 66Z" className={clsx('transition-colors duration-500', green ? 'fill-gain/25' : 'fill-accent/60')} />
      </svg>
      <span className="absolute top-11 left-1/2 grid size-12 -translate-x-1/2 place-items-center rounded-full bg-surface font-bold">{seal}</span>
      <div className="px-5 pt-26 pb-5">{children}</div>
    </div>
  )
}

type StepId = 'senders' | 'script' | 'connect'

function Mailbox({ box }: { box: EmailBox }) {
  const connected = isConnected(box)
  const hasSenders = box.senders.length > 0
  // A finished account starts folded; a new one opens on what is missing.
  const [open, setOpen] = useState(!connected)
  const [step, setStep] = useState<StepId | undefined>(connected ? undefined : hasSenders ? 'script' : 'senders')
  const panel = useId()
  const toggle = (id: StepId) => setStep((s) => (s === id ? undefined : id))
  const seal = box.error ? (
    <TriangleAlert className="size-5 text-loss" aria-hidden />
  ) : connected ? (
    <Check className="size-6 text-gain-ink" strokeWidth={3} aria-hidden />
  ) : (
    <span className="text-sm tabular-nums" aria-hidden>{hasSenders ? 1 : 0}/3</span>
  )

  return (
    <article aria-label={box.name}>
      <Envelope tone={connected && !box.error ? 'connected' : 'pending'} seal={seal}>
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-2xl font-bold tracking-tight">{box.name}</h2>
            <p className="mt-0.5 text-sm text-ink/75">
              {!connected ? 'Not connected yet' : box.syncedAt ? `Read ${formatDistanceToNow(box.syncedAt, { addSuffix: true })}` : 'Connected'}
            </p>
          </div>
          <button type="button" className={`${pill} bg-ink text-white`} aria-expanded={open} aria-controls={panel} onClick={() => setOpen((v) => !v)}>
            {open ? 'Close' : connected ? 'Edit' : 'Set up'}
          </button>
        </div>
      </Envelope>
      {box.error && <p role="alert" className="mt-2 rounded-tile bg-surface px-5 py-4 text-sm font-medium text-loss">{box.error}</p>}
      <div id={panel} hidden={!open} className="mt-2 rounded-card bg-surface px-5 py-2">
        <Step n={1} title="Who writes to this Gmail" done={hasSenders} summary={box.senders.join(', ')} open={step === 'senders'} onToggle={() => toggle('senders')}>
          <Senders box={box} />
          {!connected && <Button className="mt-5 w-full" disabled={!hasSenders} onClick={() => setStep('script')}>Continue</Button>}
        </Step>
        <Step n={2} title="Put the script in that Gmail" done={connected} summary={connected ? 'Copy it again after changing addresses' : undefined} open={step === 'script'} onToggle={() => toggle('script')}>
          <Script box={box} connected={connected} />
          {!connected && hasSenders && <Button className="mt-5 w-full" onClick={() => setStep('connect')}>I have the URL and key</Button>}
        </Step>
        <Step n={3} title="Connect it" done={connected} summary={connected ? 'Connected' : undefined} open={step === 'connect'} onToggle={() => toggle('connect')}>
          <Connection
            box={box}
            connected={connected}
            onConnected={() => {
              setStep(undefined)
              setOpen(false)
            }}
          />
        </Step>
        <button
          type="button"
          className="my-1 min-h-11 text-sm font-semibold text-loss"
          onClick={() => {
            if (confirm(`Remove "${box.name}"? Saved transactions stay.`)) void removeEmailBox(box.id)
          }}
        >
          Remove this account
        </button>
      </div>
    </article>
  )
}

function Step({ n, title, done, summary, open, onToggle, children }: { n: number; title: string; done: boolean; summary?: string | undefined; open: boolean; onToggle: () => void; children: ReactNode }) {
  const body = useId()
  return (
    <section className="border-b border-line">
      <h3>
        <button type="button" aria-expanded={open} aria-controls={body} onClick={onToggle} className="flex min-h-16 w-full items-center gap-3 py-3 text-left">
          <span className={clsx('grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold', done ? 'bg-gain-soft' : open ? 'bg-accent' : 'bg-chip')}>
            {done ? <Check className="size-4" strokeWidth={3} aria-label="Done" /> : n}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{title}</span>
            {!open && summary && <span className="block truncate text-sm text-muted">{summary}</span>}
          </span>
          <ChevronDown className={clsx('size-5 shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
      </h3>
      <div id={body} hidden={!open} className="pt-1 pb-5">{children}</div>
    </section>
  )
}

function Senders({ box }: { box: EmailBox }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()

  async function add(address: string, bank?: string) {
    try {
      await addSender(box.id, address)
      // Name a new account after its bank, unless the user already named it.
      if (bank && /^E-mail \d+$/.test(box.name)) await renameEmailBox(box.id, bank)
      setValue('')
      setError(undefined)
    } catch (e) {
      setError(message(e))
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    void add(value)
  }
  const full = box.senders.length >= MAX_SENDERS
  const suggestions = full ? [] : KNOWN_SENDERS.filter((k) => !box.senders.includes(k.address))

  return (
    <>
      <p className="text-sm text-muted">Add the bank's address, not yours. In Gmail, open one of its e-mails and tap the arrow next to "to me".</p>
      {box.senders.length > 0 && (
        <ul className="mt-4 space-y-2">
          {box.senders.map((s) => (
            <li key={s} className="flex items-center rounded-tile bg-gain-tint pl-4 text-[15px] font-medium">
              <span className="min-w-0 flex-1 py-3 break-all">{s}</span>
              <button type="button" aria-label={`Remove ${s}`} className="grid size-12 shrink-0 place-items-center" onClick={() => void removeSender(box.id, s)}>
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {full && <p className="mt-3 text-sm text-muted">This is the maximum of {MAX_SENDERS} addresses. Remove one to add another.</p>}
      <form onSubmit={submit} hidden={full} className="relative mt-4">
        <input
          aria-label="Bank's address"
          className={`${inputClass} pr-20`}
          inputMode="email"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="payments@bank.com"
        />
        <button type="submit" className="absolute inset-y-1 right-1 rounded-2xl bg-chip px-4 text-sm font-semibold disabled:opacity-40" disabled={!value.trim()}>Add</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-loss">{error}</p>}
      {suggestions.map((k) => (
        <button key={k.address} type="button" className={`${pill} mt-2 bg-accent-soft`} onClick={() => void add(k.address, k.name)}>
          <Plus className="size-4" aria-hidden /> {k.name}
        </button>
      ))}
      <div className="mt-5">
        <Field label="Name for this account">
          <input key={box.name} className={inputClass} defaultValue={box.name} maxLength={60} onBlur={(e) => void renameEmailBox(box.id, e.target.value)} />
        </Field>
      </div>
    </>
  )
}

/** A touch phone that can share files. Google's script editor is hard to use there, so the files go to a computer. */
function canSend(senders: readonly string[]): boolean {
  if (!window.matchMedia?.('(pointer: coarse)').matches || senders.length === 0) return false
  return navigator.canShare?.({ files: scriptFiles(senders) }) ?? false
}

function Script({ box, connected }: { box: EmailBox; connected: boolean }) {
  const [copyHere, setCopyHere] = useState(false)
  if (box.senders.length === 0) return <p className="text-sm text-muted">Add the bank's address in step 1 first. The script is written for it.</p>
  const send = canSend(box.senders)
  return (
    <>
      {send && <SendFiles senders={box.senders} />}
      {send && !copyHere ? (
        <button type="button" className="mt-1 min-h-11 w-full text-sm font-semibold text-muted" onClick={() => setCopyHere(true)}>Copy them on this phone instead</button>
      ) : (
        <div className={clsx('space-y-5', send && 'mt-5 border-t border-line pt-5')}>
          <a href="https://script.google.com" target="_blank" rel="noreferrer" className={`${pill} w-full bg-chip`}>
            Open script.google.com <ExternalLink className="size-4" aria-hidden />
          </a>
          <CopyRow name="Code.gs" hint="Replace everything in theirs" text={() => buildScript(box.senders)} />
          {!connected && <CopyRow name="appsscript.json" hint="Show it in Project settings, paste, and save" text={() => SCRIPT_MANIFEST} />}
        </div>
      )}
      {connected ? (
        <p className="mt-5 text-sm text-muted">After changing addresses, paste Code.gs again. Then tap Deploy, Manage deployments, Edit, New version. The URL and key stay the same.</p>
      ) : (
        <dl className="mt-4 space-y-4 border-t border-line pt-5 text-sm">
          {SETUP_STEPS.filter((s) => s.run || (send && !copyHere && s.paste)).map((s) => (
            <div key={s.title}>
              <dt className="text-[15px] font-medium">{s.title}</dt>
              <dd className="mt-0.5 text-muted">{s.detail}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}

function SendFiles({ senders }: { senders: readonly string[] }) {
  const [error, setError] = useState<string>()
  async function send() {
    setError(undefined)
    try {
      await navigator.share({ files: scriptFiles(senders) })
    } catch (e) {
      // Closing the share sheet is not a failure.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError('The files could not be sent. Copy them on this phone instead.')
    }
  }
  return (
    <>
      <p className="font-medium">It is easier on a computer</p>
      <p className="mt-1 text-sm text-muted">Choose WhatsApp and send the two files to yourself. On the computer, open each one and copy all its text.</p>
      <Button variant="gain" className="mt-4 w-full" onClick={() => void send()}>
        <Send className="size-4" aria-hidden /> Send the two files
      </Button>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-loss">{error}</p>}
    </>
  )
}

function Connection({ box, connected, onConnected }: { box: EmailBox; connected: boolean; onConnected: () => void }) {
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  if (connected) {
    return (
      <>
        <p className="text-sm text-muted">Disconnecting stops reading this Gmail. Your addresses and saved transactions stay.</p>
        <button type="button" className={`${pill} mt-4 w-full bg-chip`} onClick={() => void disconnectEmailBox(box.id)}>Disconnect</button>
      </>
    )
  }

  async function connect(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(undefined)
    try {
      await connectEmailBox(box.id, { url, key })
      setUrl('')
      setKey('')
      onConnected()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={(e) => void connect(e)} className="space-y-4">
      <Field label="Script URL">
        <input className={inputClass} inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/…/exec" />
      </Field>
      <Field label="Script key">
        <input className={inputClass} type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      </Field>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <Button type="submit" variant="gain" className="w-full" disabled={busy || !url.trim() || !key.trim()}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} {busy ? 'Connecting' : 'Connect'}
      </Button>
      <p className="text-sm text-muted">Both stay on this phone and are never included in backups.</p>
    </form>
  )
}

function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Tap outside or Back closes it (light dismiss).
      {...{ closedby: 'any' }}
      aria-label="How it works"
      className="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[32px] bg-surface p-0 backdrop:bg-ink/40"
    >
      <div className="sticky top-0 flex items-center justify-between bg-surface px-6 pt-5 pb-3">
        <h2 className="text-xl font-semibold">How it works</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-chip">
          <X className="size-5" />
        </button>
      </div>
      <div className="px-6 pb-8">
        <p className="text-[15px] text-muted">Your bank e-mails you each payment. Dime Box reads those e-mails and records them when you open the app.</p>
        <ol className="mt-6 space-y-4">
          {SETUP_STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft font-bold" aria-hidden>{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{step.title}</span>
                <span className="block text-sm text-muted">{step.detail}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted">Easier on a computer: step 2 of each account sends both files to your WhatsApp. You do this once for each Gmail.</p>
        <Button className="mt-5 w-full" onClick={onClose}>Got it</Button>
      </div>
    </dialog>
  )
}
