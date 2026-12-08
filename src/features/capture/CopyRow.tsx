import { clsx } from 'clsx'
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

/** A file to paste elsewhere: copies it, or shows the text when the browser refuses the clipboard. */
export function CopyRow({ name, hint, text }: { name: string; hint: string; text: () => string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'refused'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text())
      setState('copied')
    } catch {
      setState('refused')
    }
  }
  return (
    <>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{name}</p>
          <p className="text-sm text-muted">{hint}</p>
        </div>
        <button type="button" aria-label={`Copy ${name}`} className={clsx('inline-flex min-h-11 min-w-26 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors', state === 'copied' ? 'bg-gain-tint text-gain-ink' : 'bg-gain-soft')} onClick={() => void copy()}>
          {state === 'copied' ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {state === 'copied' ? 'Copied' : 'Copy'}
        </button>
      </div>
      <output className="sr-only">{state === 'copied' ? `${name} copied` : ''}</output>
      {state === 'refused' && (
        <div className="mt-2">
          <p role="alert" className="text-sm font-medium">Your browser blocked copying. Select this text and copy it.</p>
          <textarea readOnly aria-label={`Text of ${name}`} className="mt-2 h-36 w-full rounded-tile border border-line p-3 text-xs" value={text()} onFocus={(e) => e.target.select()} />
        </div>
      )}
    </>
  )
}
