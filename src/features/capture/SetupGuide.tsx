import { clsx } from 'clsx'
import { Check, ChevronDown, Code2, Mail, Play, Plus, Save, Settings, TriangleAlert, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/ui/primitives'

/** Marks the one thing to tap or look at in a drawing. */
function Spot({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={clsx('relative inline-flex rounded-xl bg-gain-soft font-bold ring-3 ring-ink', className)}>
      <span className="absolute -inset-1 rounded-2xl ring-3 ring-ink/40 motion-safe:animate-ping" />
      <span className="relative flex w-full items-center gap-1.5 px-3 py-2">{children}</span>
    </span>
  )
}

/** Which tap comes first, when a drawing has two. */
function Order({ n }: { n: number }) {
  return <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ink text-xs text-white">{n}</span>
}

/** A simplified browser window, so each drawing looks like the page it stands for. */
function Page({ children, address = 'script.google.com' }: { children: ReactNode; address?: string }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-tile bg-surface text-[13px]">
      <div className="flex items-center gap-1.5 bg-chip px-3 py-2 text-xs text-muted">
        <span className="size-2 rounded-full bg-accent" />
        <span className="size-2 rounded-full bg-gain-soft" />
        <span className="ml-2 truncate">{address}</span>
      </div>
      <div className="min-h-0 flex-1 p-4">{children}</div>
    </div>
  )
}

function Lines({ widths, tone = 'bg-line' }: { widths: readonly string[]; tone?: string }) {
  return (
    <span className="block space-y-2">
      {widths.map((w, i) => <span key={`${w}-${i}`} className={clsx('block h-2 rounded-full', tone, w)} />)}
    </span>
  )
}

/** The editor with one file chosen and its text just pasted. */
function Editor({ file }: { file: 'Code.gs' | 'appsscript.json' }) {
  return (
    <Page>
      <div className="flex h-full gap-4">
        <div className="w-32 shrink-0 space-y-3">
          {(['appsscript.json', 'Code.gs'] as const).map((f) =>
            f === file ? <Spot key={f} className="w-full text-xs">{f}</Spot> : file === 'appsscript.json' && <span key={f} className="block px-3 text-xs text-muted">{f}</span>,
          )}
        </div>
        <div className="min-w-0 flex-1 rounded-xl bg-gain-tint p-3">
          <p className="mb-3 font-bold text-gain-ink">Paste</p>
          <Lines tone="bg-gain-soft" widths={['w-4/5', 'w-3/5', 'w-full', 'w-2/5', 'w-3/4']} />
        </div>
      </div>
    </Page>
  )
}

function RunBar({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-4">
      <Spot><Play className="size-3.5 fill-current" /> Run</Spot>
      <span className="flex items-center gap-1 rounded-xl border-2 border-ink px-2.5 py-1.5 font-bold">{name} <ChevronDown className="size-3.5" /></span>
    </div>
  )
}

/** One drawing, one action. The words say everything the drawing shows, for screen readers too. */
const SLIDES: ReadonlyArray<{ title: string; text: string; art: ReactNode }> = [
  {
    title: "Find your bank's address",
    text: 'Open one of its payment e-mails. Add the "From" address in step 1.',
    art: (
      <Page address="Gmail">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-accent-soft"><Mail className="size-5" /></span>
          <Lines widths={['w-28', 'w-16']} />
        </div>
        <div className="mt-5 flex items-center gap-3"><span className="text-muted">From</span><Spot>payments@bank.com</Spot></div>
        <div className="mt-6"><Lines widths={['w-full', 'w-2/3']} /></div>
      </Page>
    ),
  },
  {
    title: 'Create a project',
    text: 'Go to script.google.com with the Gmail that gets those e-mails.',
    art: (
      <Page>
        <Spot><Plus className="size-4" /> New project</Spot>
        <div className="mt-7"><Lines widths={['w-full', 'w-4/5', 'w-full', 'w-3/5']} /></div>
      </Page>
    ),
  },
  { title: 'Paste Code.gs', text: 'Delete what is there and paste the one from Dime Box.', art: <Editor file="Code.gs" /> },
  {
    title: 'Show the second file',
    text: 'Tap the gear and tick "Show appsscript.json".',
    art: (
      <Page>
        <div className="flex gap-6">
          <div className="space-y-4 text-muted">
            <Code2 className="ml-2.5 size-5" />
            <Spot><Settings className="size-5" /></Spot>
          </div>
          <div className="min-w-0 flex-1 space-y-5 pt-1">
            <Lines widths={['w-2/3']} />
            <p className="flex items-center gap-2.5 font-bold">
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-ink text-white"><Check className="size-4" strokeWidth={3} /></span>
              Show appsscript.json
            </p>
          </div>
        </div>
      </Page>
    ),
  },
  { title: 'Paste appsscript.json', text: 'Go back to the editor, open it and replace everything.', art: <Editor file="appsscript.json" /> },
  {
    title: 'Save, then run checkSetup',
    text: 'Save both files. Choose checkSetup at the top and tap Run.',
    art: (
      <Page>
        <div className="flex items-center gap-4"><Save className="size-5 shrink-0" /><RunBar name="checkSetup" /></div>
        <div className="mt-7"><Lines widths={['w-4/5', 'w-3/5', 'w-full']} /></div>
      </Page>
    ),
  },
  {
    title: 'Get past the warning',
    text: 'Google shows it because you made the script. Check that the e-mail on it is yours. Tap Advanced, then the "Go to" link below it.',
    art: (
      <Page address="Google warning">
        <div className="flex items-center gap-2.5">
          <TriangleAlert className="size-7 shrink-0 fill-loss text-white" />
          <p className="text-[15px] leading-tight font-bold">Google hasn't verified this app</p>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <Spot><Order n={1} /> Advanced</Spot>
          <span className="rounded-md bg-chip px-2.5 py-2 text-xs text-muted line-through">Back to safety</span>
        </div>
        <div className="mt-3.5"><Spot><Order n={2} /> Go to project (unsafe)</Spot></div>
      </Page>
    ),
  },
  {
    title: 'Allow only "view"',
    text: 'It should ask only to view your e-mail. If it asks to send or delete, stop.',
    art: (
      <Page address="Google permission">
        <div className="space-y-4 text-[15px] font-bold">
          <p className="flex items-center gap-3 rounded-xl bg-gain-tint p-3"><span className="grid size-8 place-items-center rounded-full bg-gain-soft"><Check className="size-5" strokeWidth={3} /></span> View your e-mail</p>
          <p className="flex items-center gap-3 rounded-xl bg-loss/10 p-3"><span className="grid size-8 place-items-center rounded-full bg-loss text-white"><X className="size-5" strokeWidth={3} /></span> Send or delete e-mail</p>
        </div>
      </Page>
    ),
  },
  {
    title: 'Run createKey, once',
    text: 'Copy the long key from the log. Keep it private, like a password.',
    art: (
      <Page>
        <RunBar name="createKey" />
        <div className="mt-6 rounded-xl bg-chip p-3">
          <p className="text-xs text-muted">Key for Dime Box:</p>
          <p className="mt-1 truncate text-base font-bold tracking-widest">••••••••••••••••••</p>
        </div>
      </Page>
    ),
  },
  {
    title: 'Deploy as a web app',
    text: 'Tap Deploy, New deployment, Web app. Then copy the URL that ends in /exec.',
    art: (
      <Page>
        <div className="flex justify-end"><Spot>Deploy</Spot></div>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5">
          <dt className="text-muted">Execute as</dt><dd className="font-bold">Me</dd>
          <dt className="text-muted">Access</dt><dd className="font-bold">Anyone</dd>
          <dt className="text-muted">URL</dt><dd className="truncate font-bold">https://…/exec</dd>
        </dl>
      </Page>
    ),
  },
  {
    title: 'Connect it here',
    text: 'Paste the URL and the key in step 3. New bank e-mails are added when you open the app.',
    art: (
      <Page address="Dime Box">
        <div className="space-y-2.5">
          <p className="rounded-xl border border-line px-3 py-2">https://…/exec</p>
          <p className="rounded-xl border border-line px-3 py-2 tracking-widest">••••••••••</p>
          <Spot className="w-full"><span className="w-full text-center">Connect</span></Spot>
        </div>
      </Page>
    ),
  },
]

/** The setup as a set of drawings to step through by tapping or swiping. */
export function SetupGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number }>(undefined)
  const [at, setAt] = useState(0)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const last = at === SLIDES.length - 1
  const slide = SLIDES[at]!
  const go = (to: number) => setAt(Math.min(SLIDES.length - 1, Math.max(0, to)))
  function finish() {
    setAt(0)
    onClose()
  }
  return (
    <dialog
      ref={ref}
      // Closing midway keeps the place, to come back to after doing a step.
      onClose={onClose}
      {...{ closedby: 'any' }}
      aria-label="How it works"
      className="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-[32px] bg-paper p-0 backdrop:bg-ink/40"
    >
      <div
        className="p-5 pb-8"
        onTouchStart={(e) => {
          const t = e.touches[0]
          touch.current = t && { x: t.clientX, y: t.clientY }
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0]
          if (!t || !touch.current) return
          const dx = t.clientX - touch.current.x
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(t.clientY - touch.current.y) * 1.5) go(at + (dx < 0 ? 1 : -1))
        }}
      >
        <div className="flex items-center gap-4">
          <p className="sr-only">Step {at + 1} of {SLIDES.length}</p>
          <div aria-hidden className="flex flex-1 gap-1">
            {SLIDES.map((s, i) => <span key={s.title} className={clsx('h-1.5 flex-1 rounded-full transition-colors', i <= at ? 'bg-ink' : 'bg-ink/15')} />)}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-surface">
            <X className="size-5" />
          </button>
        </div>
        <div aria-hidden className="mt-4 h-64 rounded-card bg-accent-soft p-5">{slide.art}</div>
        <div aria-live="polite" className="mt-5 min-h-32">
          <h2 className="text-2xl font-bold tracking-tight">{slide.title}</h2>
          <p className="mt-1.5 text-[15px] text-muted">{slide.text}</p>
        </div>
        <div className="mt-3 flex gap-2">
          {at > 0 && <Button variant="ghost" onClick={() => go(at - 1)}>Back</Button>}
          <Button className="flex-1" onClick={last ? finish : () => go(at + 1)}>{last ? 'Got it' : 'Next'}</Button>
        </div>
      </div>
    </dialog>
  )
}
