import { clsx } from 'clsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { Mic, Square, X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { setSetting, useSettings } from '@/db/settings'
import { Analyzing, CaptureOutcome } from '@/features/capture/CaptureOutcome'
import { captureGroup, ingest } from '@/features/capture/pipeline'
import { Button, inputClass } from '@/ui/primitives'
import { phoneLanguage, speechLang, speechRecognition, speechSupported, type Recognition } from './speech'

type Phase = 'idle' | 'listening' | 'working' | 'error'

const INSECURE = 'The microphone only works on a secure (https) address. Open Dime Box from its https link, for example on Vercel.'

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Tap the lock next to the address (or Chrome → Site settings) and allow the microphone.',
  'service-not-allowed': "Your phone's speech service is off or blocked. Check that Google's speech app is installed and allowed.",
  'no-speech': "I didn't hear anything. Tap the mic and try again.",
  network: 'Speech recognition needs an internet connection.',
}

/** How long a result with nothing left to decide stays up before the orb closes itself. */
const AUTO_CLOSE_MS = 6000

/**
 * Voice entry without leaving the page: a floating mic that listens as soon as
 * it opens ("spent 25 on lunch with the visa"), then turns into a small card
 * with what was saved. Mounted only while open, so every opening starts clean.
 */
export function VoiceOrb({ onClose }: { onClose: () => void }) {
  const settings = useSettings()
  const [supported] = useState(speechSupported)
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string>()
  const [heard, setHeard] = useState('')
  const [typed, setTyped] = useState('')
  const [captureId, setCaptureId] = useState<string>()
  // Touching the result means the user is reading or deciding: stop the auto-close.
  const [held, setHeld] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const rec = useRef<Recognition | undefined>(undefined)
  const finalText = useRef('')

  const language = settings.voiceLanguage || phoneLanguage()

  async function submit(text: string) {
    const clean = text.trim()
    if (clean.length < 3) return
    setPhase('working')
    try {
      setCaptureId(await ingest({ origin: 'voice', text: clean }))
      setPhase('idle')
    } catch {
      setError('Say a little more, for example "spent 12 on coffee".')
      setPhase('error')
    }
  }

  function listen(lang: 'es' | 'en' = language) {
    rec.current?.abort()
    const r = speechRecognition(speechLang(lang))
    if (!r) return
    rec.current = r
    finalText.current = ''
    setHeard('')
    setError(undefined)
    setCaptureId(undefined)
    setHeld(false)
    r.onstart = () => setPhase('listening')
    r.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!
        if (res.isFinal) finalText.current += res[0]!.transcript
        else interim += res[0]!.transcript
      }
      setHeard(finalText.current + interim)
    }
    r.onerror = (e) => {
      if (e.error === 'aborted') return
      // Browsers never offer the mic on plain http (except localhost), so explain that case.
      const insecure = !window.isSecureContext && (e.error === 'not-allowed' || e.error === 'service-not-allowed')
      setError(insecure ? INSECURE : (ERRORS[e.error] ?? `Speech recognition failed (${e.error}).`))
      setPhase('error')
    }
    r.onend = () => {
      if (rec.current !== r) return // replaced by a newer session (language switch, "Say another")
      setPhase((p) => (p === 'listening' ? 'idle' : p))
      if (finalText.current) void submit(finalText.current)
    }
    r.start()
  }

  // Open over the page and start listening right away; closing (or leaving) frees the mic.
  const listenOnOpen = useEffectEvent(() => listen())
  useEffect(() => {
    const d = dialog.current
    if (d && !d.open) d.showModal()
    if (!speechSupported()) return
    const t = window.setTimeout(listenOnOpen, 150)
    return () => {
      window.clearTimeout(t)
      const r = rec.current
      rec.current = undefined
      r?.abort()
    }
  }, [])

  // Everything said was saved and nothing needs a decision: show it for a moment, then get out of the way.
  const allSaved = useLiveQuery(async () => {
    if (!captureId) return false
    const group = await captureGroup(captureId)
    return group.length > 0 && group.every((c) => c.status === 'accepted' && c.transactionId && !c.needsAccount)
  }, [captureId])
  useEffect(() => {
    if (!allSaved || held) return
    const t = window.setTimeout(onClose, AUTO_CLOSE_MS)
    return () => window.clearTimeout(t)
  }, [allSaved, held, onClose])

  const listening = phase === 'listening'
  const showCard = phase === 'working' || Boolean(captureId) || !supported
  const hint = listening
    ? language === 'es' ? 'Listening in Spanish…' : 'Listening in English…'
    : language === 'es' ? 'Tap the mic and say one or more, like "gasté 25 en almuerzo con la visa y 10 en taxi"' : 'Tap the mic and say one or more, like "spent 25 on lunch with the visa and 10 on a taxi"'

  const closeButton = (
    <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-surface shadow-[0_4px_14px_rgb(29_28_34/0.12)]">
      <X className="size-5" />
    </button>
  )

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      // Back closes it; a tap on the page behind does not, so a stray touch never cuts a sentence short.
      // overflow-visible: the dialog's default scrolling would show a scrollbar for the listening pulse.
      aria-label="Voice entry"
      className="mx-auto mt-auto mb-0 w-full max-w-md overflow-visible bg-transparent p-0 backdrop:bg-ink/25"
    >
      <div className="px-4 pt-4 pb-safe">
        {showCard ? (
          <div
            onPointerDown={() => setHeld(true)}
            className="max-h-[80dvh] overflow-y-auto rounded-card bg-paper p-4 shadow-[0_8px_30px_rgb(29_28_34/0.18)] transition duration-200 starting:translate-y-4 starting:opacity-0"
          >
            {supported ? (
              heard && <p className="mb-3 px-1 text-sm text-muted">“{heard}”</p>
            ) : (
              <div className="mb-3 space-y-3">
                <p className="px-1 text-sm text-muted">Voice recognition isn't available in this browser. Type it, or use your keyboard's mic.</p>
                <textarea
                  className={`${inputClass} h-24 resize-none py-3`}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder="spent 25 on lunch with the visa"
                />
                {error && <p role="alert" className="px-1 text-sm font-medium text-loss">{error}</p>}
              </div>
            )}
            {phase === 'working' && <Analyzing detail="Reading what you said" compact />}
            {phase !== 'working' && captureId && <CaptureOutcome id={captureId} compact />}
            <div className="mt-4 flex items-center gap-2">
              {supported ? (
                <Button variant="gain" className="flex-1" disabled={phase === 'working'} onClick={() => listen()}>
                  <Mic className="size-5" /> Say another
                </Button>
              ) : (
                <Button
                  variant="gain"
                  className="flex-1"
                  disabled={phase === 'working' || typed.trim().length < 3}
                  onClick={() => {
                    setError(undefined)
                    void submit(typed).then(() => setTyped(''))
                  }}
                >
                  Add
                </Button>
              )}
              <Button className="flex-1" onClick={onClose}>Done</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-full rounded-card bg-surface px-5 py-4 text-center shadow-[0_8px_30px_rgb(29_28_34/0.14)] transition duration-200 starting:translate-y-2 starting:opacity-0">
              {error ? (
                <p role="alert" className="text-sm font-medium text-loss">{error}</p>
              ) : (
                <>
                  <p className={clsx(heard ? 'text-xl font-semibold' : 'text-sm text-muted')} aria-live="polite">{heard || hint}</p>
                  {!heard && !listening && (
                    <p className="mt-2 text-xs text-muted">Your phone's speech service turns your voice into text (Google, in Chrome). Only the text is sent to Claude.</p>
                  )}
                </>
              )}
            </div>
            <div className="mt-4 grid w-full grid-cols-3 items-center">
              <fieldset className="m-0 flex justify-self-start rounded-full border-0 bg-surface p-1 shadow-[0_4px_14px_rgb(29_28_34/0.12)]">
                <legend className="sr-only">Voice language</legend>
                {(['es', 'en'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={language === l}
                    aria-label={l === 'es' ? 'Spanish' : 'English'}
                    onClick={() => {
                      void setSetting('voiceLanguage', l)
                      if (listening) listen(l)
                    }}
                    className={clsx('rounded-full px-3 py-1.5 text-sm font-bold uppercase', language === l ? 'bg-ink text-white' : 'text-muted')}
                  >
                    {l}
                  </button>
                ))}
              </fieldset>
              <span className="relative grid size-20 place-items-center justify-self-center transition duration-200 starting:scale-50 starting:opacity-0">
                {listening && <span aria-hidden className="absolute inset-0 rounded-full bg-gain-soft motion-safe:animate-ping" />}
                <button
                  type="button"
                  onClick={() => (listening ? rec.current?.stop() : listen())}
                  aria-label={listening ? 'Stop listening' : 'Start listening'}
                  className={clsx(
                    'relative grid size-20 place-items-center rounded-full shadow-[0_8px_24px_rgb(29_28_34/0.22)] ring-4 ring-surface transition-transform active:scale-95',
                    listening ? 'bg-ink text-white' : 'bg-gain-soft text-ink',
                  )}
                >
                  {listening ? <Square className="size-7" /> : <Mic className="size-8" />}
                </button>
              </span>
              <span className="justify-self-end">{closeButton}</span>
            </div>
          </div>
        )}
      </div>
    </dialog>
  )
}
