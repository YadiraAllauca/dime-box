import { z } from 'zod'
import { db } from '@/db/db'
import { addCapture, addTransaction, deleteTransaction } from '@/db/repo'
import { getSettings } from '@/db/settings'
import type { CaptureItem, CaptureOrigin, TransactionType } from '@/domain/types'
import { autoDecision } from './autoDecision'

/**
 * Entry point for every external source (paste, Android share sheet,
 * MacroDroid batches). Each capture is stored, classified, and then saved,
 * dismissed or left for review by `autoDecision()`.
 */
export const IncomingCaptureSchema = z.object({
  origin: z.enum(['paste', 'share', 'notification', 'email']),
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

export async function classifyCapture(id: string): Promise<void> {
  const item = await db.captures.get(id)
  if (!item) return
  const [settings, categories, accounts] = await Promise.all([
    getSettings(),
    db.categories.toArray(),
    db.accounts.toArray(),
  ])
  try {
    // Lazy-load the Anthropic SDK so it isn't in the startup bundle.
    const { classifyText } = await import('@/features/ai/classifier')
    const suggestion = await classifyText(item.text, {
      apiKey: settings.anthropicApiKey,
      model: settings.aiModel,
      baseCurrency: settings.baseCurrency,
      categories,
      accounts,
    })
    await db.captures.update(id, { status: 'suggested', suggestion, error: undefined })
    if (!settings.autoSaveCaptures) return

    const decision = autoDecision(suggestion, {
      receivedAt: item.receivedAt,
      accounts,
      categories,
      defaultAccountId: settings.captureAccountId || undefined,
    })
    if (decision.action === 'save') {
      const transactionId = await addTransaction({ ...decision.input, note: item.text.slice(0, 500), source: 'capture' })
      await db.captures.update(id, { status: 'accepted', transactionId, autoHandled: true })
    } else if (decision.action === 'dismiss') {
      await db.captures.update(id, { status: 'dismissed', autoHandled: true })
    } else {
      await db.captures.update(id, { reviewReason: decision.reason })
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

const RECENT_MS = 7 * 86_400_000

/** Ingest several messages, skipping ones already captured in the last 7 days. */
export async function ingestBatch(
  texts: readonly string[],
  origin: IncomingCapture['origin'] = 'notification',
  now = Date.now(),
): Promise<{ ids: string[]; duplicates: number }> {
  const normalize = (t: string) => t.replace(/\s+/g, ' ').trim().toLowerCase()
  const recent = await db.captures.where('receivedAt').above(now - RECENT_MS).toArray()
  const known = new Set(recent.map((c) => normalize(c.text)))
  const ids: string[] = []
  let duplicates = 0
  for (const text of texts) {
    const key = normalize(text)
    if (known.has(key)) {
      duplicates++
      continue
    }
    known.add(key)
    ids.push(await ingest({ origin, text }))
  }
  return { ids, duplicates }
}
