import { z } from 'zod'
import { db } from '@/db/db'
import { addCapture, addTransaction, convertToTransfer, deleteTransaction } from '@/db/repo'
import { getSettings } from '@/db/settings'
import type { Account, CaptureImage, CaptureItem, CaptureOrigin, CaptureSuggestion, Category, TransactionType } from '@/domain/types'
import type { Settings } from '@/db/settings'
import { autoDecision, NOTE_MERGED, otherCategoryIds, rowsMissingAccount } from './autoDecision'

/**
 * Entry point for every external source (paste, Android share sheet,
 * voice entry, screenshots, Android notifications, bank e-mails). Each capture is stored, classified, and then saved,
 * dismissed or left for review by `autoDecision()`.
 */
export const IncomingCaptureSchema = z.object({
  origin: z.enum(['paste', 'share', 'notification', 'email', 'voice', 'screenshot', 'photo']),
  text: z.string().trim().min(3).max(4_000),
  sourceApp: z.string().max(200).optional(),
  /** When the text was produced, if earlier than now (a notification read later). */
  receivedAt: z.number().int().positive().optional(),
})

export type IncomingCapture = z.infer<typeof IncomingCaptureSchema>

export async function ingest(input: IncomingCapture): Promise<string> {
  const id = await storeCapture(input)
  await classifyIfEnabled(id)
  return id
}

/** A capture followed by everything split from it (voice sentence, screenshot), in order. */
export async function captureGroup(id: string): Promise<CaptureItem[]> {
  const first = await db.captures.get(id)
  if (!first) return []
  const same = await db.captures.where('receivedAt').equals(first.receivedAt).toArray()
  return [first, ...same.filter((c) => c.groupId === id).sort((a, b) => (a.groupIndex ?? 0) - (b.groupIndex ?? 0))]
}

/** Validate and store a capture without classifying it, for callers that store more in the same database transaction. */
export async function storeCapture(input: IncomingCapture): Promise<string> {
  const parsed = IncomingCaptureSchema.parse(input)
  return addCapture({
    origin: parsed.origin satisfies CaptureOrigin,
    text: parsed.text,
    ...(parsed.sourceApp ? { sourceApp: parsed.sourceApp } : {}),
    ...(parsed.receivedAt ? { receivedAt: parsed.receivedAt } : {}),
  })
}

/** Start classifying a stored capture when AI is on. */
export async function classifyIfEnabled(id: string): Promise<void> {
  const settings = await getSettings()
  // Fire and forget: the inbox shows progress via live queries.
  if (settings.aiAutoClassify && settings.anthropicApiKey) void classifyCapture(id)
}

/**
 * Classify the e-mails that were never read: new ones, and any left from when there was
 * no API key or the app was closed midway. Ones the user sent back to review are left alone.
 */
export async function classifyPendingEmails(): Promise<void> {
  const settings = await getSettings()
  if (!settings.aiAutoClassify || !settings.anthropicApiKey) return
  const pending = await db.captures.where('status').equals('pending').filter((c) => c.origin === 'email' && !c.reviewReason && !inFlight.has(c.id)).toArray()
  for (const c of pending) void classifyCapture(c.id)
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
  await classifyIfEnabled(id)
  return id
}

interface Env {
  settings: Settings
  categories: Category[]
  accounts: Account[]
}

const DAY = 86_400_000

const MAX_NOTE = 500

/** The note a capture gives its transaction: the short line when there is one, otherwise the captured text. */
export function captureNote(item: Pick<CaptureItem, 'text' | 'note'>): string {
  return (item.note ?? item.text).slice(0, MAX_NOTE)
}

/** Store a suggestion on a capture, then save / dismiss / flag it per the auto-save rules. */
async function applySuggestion(id: string, receivedAt: number, note: string, suggestion: CaptureSuggestion, env: Env) {
  await db.captures.update(id, { status: 'suggested', suggestion, error: undefined, needsAccount: undefined })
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
    const transactionId = await addTransaction({ ...decision.input, note, source: 'capture' })
    await db.captures.update(id, { status: 'accepted', transactionId, autoHandled: true })
  } else if (decision.action === 'merge') {
    // The other side of a transfer between own accounts was captured earlier: keep one transaction for both.
    const { transactionId, input } = decision
    const previous = await db.transactions.get(transactionId)
    const merged = [previous?.note, note].filter(Boolean).join('\n').slice(0, MAX_NOTE)
    await convertToTransfer(transactionId, { accountId: input.accountId, toAccountId: input.toAccountId, amount: input.amount, date: input.date, note: merged })
    await db.captures.filter((c) => c.transactionId === transactionId).modify({ autoNote: NOTE_MERGED })
    await db.captures.update(id, { status: 'accepted', transactionId, autoHandled: true, autoNote: NOTE_MERGED })
  } else if (decision.action === 'dismiss') {
    await db.captures.update(id, { status: 'dismissed', autoHandled: true, ...(decision.note ? { autoNote: decision.note } : {}) })
  } else {
    await db.captures.update(id, { reviewReason: decision.reason })
  }
}

// Suggestions are stored and decided one at a time: two sides of a transfer read
// together must see each other's transaction. The model calls still overlap.
let applying: Promise<unknown> = Promise.resolve()
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const run = applying.then(task, task)
  applying = run.catch(() => {})
  return run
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

async function loadEnv(): Promise<Env> {
  const [settings, categories, accounts] = await Promise.all([
    getSettings(),
    db.categories.toArray(),
    // The internal "Lent" account is never offered to Claude or used for captures.
    db.accounts.toArray().then((all) => all.filter((a) => a.kind !== 'loan')),
  ])
  return { settings, categories, accounts }
}

async function runClassification(id: string): Promise<void> {
  const item = await db.captures.get(id)
  if (!item) return
  const env = await loadEnv()
  const { settings, categories, accounts } = env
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
    const found = await extractTransactions(item.image ? { image: item.image } : { text: item.text, ...(item.sourceApp ? { sender: item.sourceApp } : {}) }, ctx)
    await oneAtATime(async () => {
      if (found.length === 0) {
        await applySuggestion(id, item.receivedAt, captureNote(item), { isTransaction: false, type: 'expense', amount: 0, confidence: 0.95 }, env)
        return
      }
      // One capture per transaction, in order, so the duplicate guard sees earlier ones.
      // A single text transaction keeps the full original message; otherwise each gets its own line.
      // An e-mail is kept whole for review, but its transaction only gets the short line as a note.
      const keepText = !item.image && found.length === 1
      const lineAsNote = item.origin === 'email'
      const missingAccount = item.image ? rowsMissingAccount(found.map((f) => f.suggestion), accounts) : new Set<number>()
      for (const [i, f] of found.entries()) {
        const text = keepText ? item.text : f.line
        const note = lineAsNote && text !== f.line ? f.line : undefined
        let targetId = id
        if (i === 0) await db.captures.update(id, { text, image: undefined, note })
        else targetId = await addCapture({ origin: item.origin, text, receivedAt: item.receivedAt, groupId: id, groupIndex: i })
        if (missingAccount.has(i)) {
          await db.captures.update(targetId, { status: 'suggested', suggestion: f.suggestion, error: undefined, needsAccount: true })
        } else {
          await applySuggestion(targetId, item.receivedAt, captureNote({ text, note }), f.suggestion, env)
        }
      }
    })
  } catch (err) {
    await db.captures.update(id, {
      status: 'failed',
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

/** Put the movements of a list on the account the user chose, then decide each one as usual. */
export async function assignAccount(ids: readonly string[], accountId: string): Promise<void> {
  await oneAtATime(async () => {
    const env = await loadEnv()
    if (!env.accounts.some((a) => a.id === accountId && !a.archived)) throw new Error('That account is no longer available.')
    for (const id of ids) {
      const item = await db.captures.get(id)
      // Already answered (a second tap, or another screen).
      if (!item?.needsAccount || !item.suggestion) continue
      await applySuggestion(id, item.receivedAt, captureNote(item), { ...item.suggestion, accountId }, env)
    }
  })
}

/** Skip the account question: each movement becomes a normal item to review. */
export async function reviewOneByOne(ids: readonly string[]): Promise<void> {
  await oneAtATime(() =>
    db.captures.where('id').anyOf(ids).filter((c) => Boolean(c.needsAccount)).modify({ needsAccount: undefined, reviewReason: 'No account' }),
  )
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
    note: captureNote(item),
    source: 'capture',
  })
  await db.captures.update(item.id, { status: 'accepted', transactionId, autoHandled: false })
  return transactionId
}

export async function dismissCapture(id: string): Promise<void> {
  await db.captures.update(id, { status: 'dismissed', autoHandled: false })
}

/**
 * Undo an automatic save or dismissal: remove the transaction and send the capture to review.
 * Captures merged into one transfer share its transaction, so they all go back together.
 */
export async function undoAutoHandled(item: CaptureItem): Promise<void> {
  const { transactionId } = item
  const linked = transactionId ? await db.captures.filter((c) => c.transactionId === transactionId).toArray() : []
  if (transactionId) await deleteTransaction(transactionId)
  for (const capture of linked.some((c) => c.id === item.id) ? linked : [item, ...linked]) {
    await db.captures.update(capture.id, {
      status: capture.suggestion ? 'suggested' : 'pending',
      autoHandled: false,
      transactionId: undefined,
      autoNote: undefined,
      reviewReason: 'Undone',
    })
  }
}
