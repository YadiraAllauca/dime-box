import { clsx } from 'clsx'
import { Camera, ImagePlus, Keyboard, Loader2, Mic, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useScreenshotPicker } from '@/features/screenshot/useScreenshotPicker'

export type QuickAddType = 'expense' | 'income' | 'transfer'

/** Bottom sheet opened by the Expense / Income / Transfer buttons: type it, or let Claude read a photo, screenshot or voice. */
export function QuickAddSheet({ type, onClose }: { type: QuickAddType | undefined; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const shot = useScreenshotPicker()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (type && !d.open) d.showModal()
    if (!type && d.open) d.close()
  }, [type])

  const tone = type === 'income' ? 'bg-gain-soft' : type === 'transfer' ? 'bg-gain-tint' : 'bg-accent'
  const label = type ?? 'expense'
  const transfer = type === 'transfer'

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Tap outside or Back closes it (light dismiss).
      {...{ closedby: 'any' }}
      aria-label={`Add ${label}`}
      className="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-[32px] bg-paper p-0 backdrop:bg-ink/40"
    >
      {shot.input}
      <div className="p-5 pb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Add {label}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full bg-surface">
            <X className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Option as="link" to={`/new?type=${type ?? 'expense'}`} className={tone} icon={<Keyboard className="size-6" />} title="Type it" detail="Keypad and calculator" />
          <Option as="button" onClick={shot.openCamera} disabled={shot.preparing} icon={<Camera className="size-6" />} title="Photo" detail={transfer ? "A transfer receipt" : "A receipt or ticket"} />
          <Option
            as="button"
            onClick={shot.open}
            disabled={shot.preparing}
            icon={shot.preparing ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
            title="Screenshot"
            detail={transfer ? "A bank transfer" : "A notification or bank app"}
          />
          <Option as="link" to="/voice" icon={<Mic className="size-6" />} title="Voice" detail={transfer ? "\u201cMoved 100 to savings\u201d" : "Say it, even several"} />
        </div>
        {shot.error && <p role="alert" className="mt-3 text-sm font-medium text-loss">{shot.error}</p>}
      </div>
    </dialog>
  )
}

type OptionProps = { icon: ReactNode; title: string; detail: string; className?: string } & (
  | { as: 'link'; to: string }
  | { as: 'button'; onClick: () => void; disabled?: boolean }
)

function Option(props: OptionProps) {
  const cls = clsx('flex min-h-28 flex-col justify-between rounded-card p-4 text-left active:scale-[0.98] disabled:opacity-60', props.className ?? 'bg-surface')
  const body = (
    <>
      <span className="grid size-11 place-items-center rounded-full bg-paper">{props.icon}</span>
      <span>
        <span className="block font-semibold">{props.title}</span>
        <span className="block text-xs text-muted">{props.detail}</span>
      </span>
    </>
  )
  if (props.as === 'link') return <Link to={props.to} className={cls}>{body}</Link>
  return <button type="button" onClick={props.onClick} disabled={props.disabled} className={cls}>{body}</button>
}
