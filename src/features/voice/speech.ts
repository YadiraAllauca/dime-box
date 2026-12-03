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

/** BCP 47 tag for the chosen language, keeping the phone's region when it matches (es-PE, en-GB…). */
export function speechLang(choice: '' | 'es' | 'en', phone = navigator.language || 'en-US'): string {
  if (!choice) return phone
  if (phone.toLowerCase().startsWith(choice)) return phone
  return choice === 'es' ? 'es-419' : 'en-US'
}

/** Which toggle option the phone language corresponds to. */
export const phoneLanguage = (phone = navigator.language || 'en'): 'es' | 'en' => (phone.toLowerCase().startsWith('es') ? 'es' : 'en')

export function speechRecognition(lang: string): Recognition | undefined {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor }
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!C) return undefined
  const r = new C()
  r.lang = lang
  r.interimResults = true
  r.continuous = false
  r.maxAlternatives = 1
  return r
}

export const speechSupported = (): boolean =>
  typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
