/** Minimal typing for the Web Speech API (Chrome exposes it as webkitSpeechRecognition). */
export interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}

type Ctor = new () => Recognition

export function speechRecognition(): Recognition | undefined {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor }
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!C) return undefined
  const r = new C()
  r.lang = navigator.language || 'en-US'
  r.interimResults = true
  r.continuous = false
  r.maxAlternatives = 1
  return r
}

export const speechSupported = (): boolean =>
  typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
