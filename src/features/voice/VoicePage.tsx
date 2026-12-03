import { clsx } from 'clsx'
import { Mic, Square } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { setSetting, useSettings } from '@/db/settings'
import { CaptureOutcome } from '@/features/capture/CaptureOutcome'
import { ingest } from '@/features/capture/pipeline'
import { Button, inputClass, Screen } from '@/ui/primitives'
import { phoneLanguage, speechLang, speechRecognition, speechSupported, type Recognition } from './speech'

type Phase = 'idle' | 'listening' | 'error'

const INSECURE = 'The microphone only works on a secure (https) address. Open Dime Box from its https link, for example on Vercel.'

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Tap the lock next to the address (or Chrome → Site settings) and allow the microphone.',
  'service-not-allowed': "Your phone's speech service is off or blocked. Check that Google's speech app is installed and allowed.",
  'no-speech': "I didn't hear anything. Tap the mic and try again.",
  network: 'Speech recognition needs an internet connection.',
}

/** Say a transaction ("spent 25 on lunch with the visa") and it's recorded. */
export function VoicePage() {
  const settings = useSettings()
  const [supported] = useState(speechSupported)
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string>()
  const [heard, setHeard] = useState('')
  const [typed, setTyped] = useState('')
  const [captureId, setCaptureId] = useState<string>()
  const rec = useRef<Recognition | undefined>(undefined)
  const finalText = useRef('')

  async function submit(text: string) {
    const clean = text.trim()
    if (clean.length < 3) return
    try {
      setCaptureId(await ingest({ origin: 'voice', text: clean }))
    } catch {
      setError('Say a little more, for example "spent 12 on coffee".')
    }
  }

  const language = settings.voiceLanguage || phoneLanguage()

  function listen(lang: 'es' | 'en' = language) {
    rec.current?.abort()
    const r = speechRecognition(speechLang(lang))
    if (!r) return
    rec.current = r
    finalText.current = ''
    setHeard('')
    setError(undefined)
    setCaptureId(undefined)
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
      setPhase((p) => (p === 'error' ? p : 'idle'))
      if (finalText.current) void submit(finalText.current)
    }
    r.start()
  }

  // Start listening right away when opened from the shortcut or the Home button.
  const listenOnOpen = useEffectEvent(() => listen())
  useEffect(() => {
    if (!speechSupported()) return
    const t = window.setTimeout(listenOnOpen, 150)
    return () => {
      window.clearTimeout(t)
      rec.current?.abort()
    }
  }, [])

  return (
    <Screen
      back
      title="Voice entry"
      action={
        supported && (
          <fieldset className="m-0 flex rounded-full border-0 bg-surface p-1">
            <legend className="sr-only">Voice language</legend>
            {(['es', 'en'] as const).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={language === l}
                aria-label={l === 'es' ? 'Spanish' : 'English'}
                onClick={() => {
                  void setSetting('voiceLanguage', l)
                  if (phase === 'listening') listen(l)
                }}
                className={clsx('rounded-full px-3 py-1.5 text-sm font-bold uppercase', language === l ? 'bg-ink text-white' : 'text-muted')}
              >
                {l}
              </button>
            ))}
          </fieldset>
        )
      }
    >
      {supported ? (
        <div className="flex flex-col items-center pt-6 text-center">
          <button
            type="button"
            onClick={() => (phase === 'listening' ? rec.current?.stop() : listen())}
            aria-label={phase === 'listening' ? 'Stop listening' : 'Start listening'}
            className={clsx(
              'grid size-32 place-items-center rounded-full transition-transform active:scale-95',
              phase === 'listening' ? 'bg-ink text-white motion-safe:animate-pulse' : 'bg-gain-soft text-ink',
            )}
          >
            {phase === 'listening' ? <Square className="size-10" /> : <Mic className="size-12" />}
          </button>
          <p className="mt-5 text-sm text-muted">
            {phase === 'listening'
              ? language === 'es' ? 'Listening in Spanish…' : 'Listening in English…'
              : language === 'es' ? 'Tap and say one or more, like "gasté 25 en almuerzo con la visa y 10 en taxi"' : 'Tap and say one or more, like "spent 25 on lunch with the visa and 10 on a taxi"'}
          </p>
          <p className="mt-6 min-h-16 text-2xl font-semibold" aria-live="polite">{heard}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">Voice recognition isn't available in this browser. Type it, or use your keyboard's mic.</p>
          <textarea
            className={`${inputClass} h-24 resize-none py-3`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="spent 25 on lunch with the visa"
          />
          <Button variant="gain" className="w-full" disabled={typed.trim().length < 3} onClick={() => void submit(typed).then(() => setTyped(''))}>
            Add
          </Button>
        </div>
      )}

      {error && <p role="alert" className="mt-4 text-center text-sm font-medium text-loss">{error}</p>}
      {captureId && <CaptureOutcome id={captureId} />}
      {supported && (
        <p className="mt-10 text-center text-xs text-muted">Your phone's speech service turns your voice into text (Google, in Chrome). Only the text is sent to Claude.</p>
      )}
    </Screen>
  )
}
