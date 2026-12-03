export const BATCH_SEPARATOR = '~~~'
export const BATCH_MAX = 50

/**
 * Split a batch sent by an automation app (e.g. MacroDroid) into messages.
 * Input is the raw URL fragment, with or without the leading `#`. Pure.
 */
export function parseBatch(fragment: string): string[] {
  let raw = fragment.startsWith('#') ? fragment.slice(1) : fragment
  try {
    raw = decodeURIComponent(raw.replace(/\+/g, ' '))
  } catch {
    // A stray "%" (e.g. "50% off") makes decoding fail; the raw text is still usable.
  }
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(BATCH_SEPARATOR)) {
    const text = part.replace(/\s+/g, ' ').trim()
    if (text.length < 3 || text.length > 4_000) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(text)
    if (out.length >= BATCH_MAX) break
  }
  return out
}
