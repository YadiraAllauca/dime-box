import { z } from 'zod'
import { db } from '@/db/db'
import { addCapture, addTransaction, deleteTransaction } from '@/db/repo'
import { getSettings } from '@/db/settings'
import type { Account, CaptureImage, CaptureItem, CaptureOrigin, CaptureSuggestion, Category, TransactionType } from '@/domain/types'
import type { Settings } from '@/db/settings'
import { autoDecision, otherCategoryIds } from './autoDecision'

/**
 * Entry point for every external source (paste, Android share sheet,
 * voice entry, screenshots). Each capture is stored, classified, and then saved,
 * dismissed or left for review by `autoDecision()`.
 */
export const IncomingCaptureSchema = z.object({
  origin: z.enum(['paste', 'share', 'notification', 'email', 'voice', 'screenshot', 'photo']),
  text: z.string().trim().min(3).max(4_000),
  sourceApp: z.string().max(200).optional(),
})

export type IncomingCapture = z.infer<typeof IncomingCaptureSchema>

export async function ingest(input: IncomingCapture): Promise<string> {
  const parsed = IncomingCaptureSchema.parse(input)
  const id = await addCapture({
    origin: parsed.origin satisfies CaptureOrigin,
    text: parsed.text,
    ...(parsed.sourceApp ? { sourceApp: parsed.sourceApp } : {}),
  })
  const settings = await getSettings()
  if (settings.aiAutoClassify && settings.anthropicApiKey) {
    // Fire and forget: the inbox shows progress via live queries.
    void classifyCapture(id)
  }
  return id
}

export const CaptureImageSchema = z.object({
  mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  // Base64; the API accepts up to 5 MB per image.
  data: z.string().min(16).max(5 * 1024 * 1024).regex(/^[A-Za-z0-9+/=]+$/),
})

/** Store a (downscaled) screenshot and classify it when AI is on. */
export async function ingestImage(image: CaptureImage, origin: 'screenshot' | 'photo' = 'screenshot'): Promise<string> {
  const parsed = CaptureImageSchema.parse(image)
  const id = await addCapture({ origin, text: origin === 'photo' ? 'Photo' : 'Screenshot', image: parsed })
  const settings = await getSettings()
  if (settings.aiAutoClassify && settings.anthropicApiKey) void classifyCapture(id)
  return id
}

interface Env {
  settings: Settings
  categories: Category[]
  accounts: Account[]
}

const DAY = 86_400_000

/** Store a suggestion on a capture, then save / dismiss / flag it per the auto-save rules. */
async function applySuggestion(id: string, receivedAt: number, text: string, suggestion: CaptureSuggestion, env: Env) {
  await db.captures.update(id, { status: 'suggested', suggestion, error: undefined })
  if (!env.settings.autoSaveCaptures) return

  const date = suggestion.date ?? receivedAt
  const existing = await db.transactions.where('date').between(date - 2 * DAY, date + 2 * DAY, true, true).toArray()
  const decision = autoDecision(suggestion, {
    receivedAt,
    accounts: env.accounts,
    categories: env.categories,
    defaultAccountId: env.settings.captureAccountId || undefined,
    fallbackCategoryIds: otherCategoryIds(env.categories),
    existing,
  })
  if (decision.action === 'save') {
    const transactionId = await addTransaction({ ...decision.input, note: text.slice(0, 500), source: 'capture' })
    await db.captures.update(id, { status: 'accepted', transactionId, autoHandled: true })
  } else if (decision.action === 'dismiss') {
    await db.captures.update(id, { status: 'dismissed', autoHandled: true })
  } else {
    await db.captures.update(id, { reviewReason: decision.reason })
  }
}

// Captures being analyzed right now (in this tab), so screens can show progress.
const inFlight = new Set<string>()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

export const classifying = {
  has: (id: string) => inFlight.has(id),
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

export async function classifyCapture(id: string): Promise<void> {
  inFlight.add(id)
  notify()
  try {
    await runClassification(id)
  } finally {
    inFlight.delete(id)
    notify()
  }
}

async function runClassification(id: string): Promise<void> {
  const item = await db.captures.get(id)
  if (!item) return
  const [settings, categories, accounts] = await Promise.all([
    getSettings(),
    db.categories.toArray(),
    // The internal "Lent" account is never offered to Claude or used for captures.
    db.accounts.toArray().then((all) => all.filter((a) => a.kind !== 'loan')),
  ])
  const env: Env = { settings, categories, accounts }
  const ctx = {
    apiKey: settings.anthropicApiKey,
    model: settings.aiModel,
    baseCurrency: settings.baseCurrency,
    categories,
    accounts,
    now: Date.now(),
  }
  try {
    // Lazy-load the Anthropic SDK so it isn't in the startup bundle.
    const { extractTransactions } = await import('@/features/ai/classifier')
    const found = await extractTransactions(item.image ? { image: item.image } : { text: item.text }, ctx)
    if (found.length === 0) {
      await applySuggestion(id, item.receivedAt, item.text, { isTransaction: false, type: 'expense', amount: 0, confidence: 0.95 }, env)
      return
    }
    // One capture per transaction, in order, so the duplicate guard sees earlier ones.
    // A single text transaction keeps the full original message; otherwise each gets its own line.
    const keepText = !item.image && found.length === 1
    for (const [i, f] of found.entries()) {
      const text = keepText ? item.text : f.line
      let targetId = id
      if (i === 0) await db.captures.update(id, { text, image: undefined })
      else targetId = await addCapture({ origin: item.origin, text, receivedAt: item.receivedAt, groupId: id, groupIndex: i })
      await applySuggestion(targetId, item.receivedAt, text, f.suggestion, env)
    }
  } catch (err) {
    await db.captures.update(id, {
      status: 'failed',
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

export interface AcceptCaptureInput {
  type: Exclude<TransactionType, 'transfer'>
  amount: number
  accountId: string
  categoryId?: string
  payee?: string
  date: number
}

export async function acceptCapture(item: CaptureItem, input: AcceptCaptureInput): Promise<string> {
  const transactionId = await addTransaction({
    ...input,
    note: item.text.slice(0, 500),
    source: 'capture',
  })
  await db.captures.update(item.id, { status: 'accepted', transactionId, autoHandled: false })
  return transactionId
}

export async function dismissCapture(id: string): Promise<void> {
  await db.captures.update(id, { status: 'dismissed', autoHandled: false })
}

/** Undo an automatic save or dismissal: remove the transaction and send the capture to review. */
export async function undoAutoHandled(item: CaptureItem): Promise<void> {
  await db.transaction('rw', [db.transactions, db.captures], async () => {
    if (item.transactionId) await deleteTransaction(item.transactionId)
    await db.captures.update(item.id, {
      status: item.suggestion ? 'suggested' : 'pending',
      autoHandled: false,
      transactionId: undefined,
      reviewReason: 'Undone',
    })
  })
}
