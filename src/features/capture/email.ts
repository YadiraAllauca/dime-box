import { z } from 'zod'
import { db } from '@/db/db'
import type { EmailBox } from '@/domain/types'
import { MAX_EMAIL_BOXES, MAX_SENDERS, parseSender } from './emailScript'
import { classifyPendingEmails, IncomingCaptureSchema, storeCapture } from './pipeline'

/**
 * Bank e-mails, read through the user's own Google Apps Scripts
 * (`docs/email-capture/`), one per Gmail account. Each script picks the messages;
 * this side asks for the new ones and stores each once as a capture.
 */
const DAY = 86_400_000
/** Ask again for the last day, in case a message showed up late in Gmail's search. */
const OVERLAP = DAY
const KEEP_SEEN = 7 * DAY
const MIN_INTERVAL = 60_000
const TIMEOUT = 45_000
const MAX_PAGES = 200

export const EmailConnectionSchema = z.object({
  // The key is sent to this address, so nothing but an Apps Script web app is accepted.
  url: z.string().trim().regex(/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/, 'The URL must look like https://script.google.com/macros/s/…/exec'),
  key: z.string().trim().min(32, 'The key is too short. Copy the whole key from the script log.').max(200, 'The key is too long.'),
})
type EmailConnection = z.infer<typeof EmailConnectionSchema>

const AnswerSchema = z.discriminatedUnion('ok', [
  // Messages are checked one by one, so a single bad one doesn't block the rest.
  z.object({ ok: z.literal(true), messages: z.array(z.unknown()), nextPageToken: z.string().min(1).optional() }),
  z.object({ ok: z.literal(false), error: z.string() }),
])
const MessageSchema = z.object({
  id: z.string().min(1).max(200),
  from: z.string().min(1).max(200),
  receivedAt: z.number().int().positive(),
  text: IncomingCaptureSchema.shape.text,
})
type Message = z.infer<typeof MessageSchema>

async function requestPage({ url, key }: EmailConnection, since: number, pageToken?: string) {
  let raw: unknown
  try {
    // A string body and no headers: Apps Script doesn't answer the preflight that JSON headers would trigger.
    const res = await fetch(url, {
      method: 'POST',
      body: JSON.stringify({ key, since, ...(pageToken ? { pageToken } : {}) }),
      credentials: 'omit',
      signal: AbortSignal.timeout(TIMEOUT),
    })
    raw = await res.json()
  } catch (err) {
    if (err instanceof SyntaxError) throw new Error('The script gave an unexpected answer. Check that it is deployed for "Anyone".', { cause: err })
    throw new Error('The script could not be reached. Check your connection and that the script is still deployed.', { cause: err })
  }
  const answer = AnswerSchema.safeParse(raw)
  if (!answer.success) throw new Error('The script gave an unexpected answer. Check that its code is up to date.')
  if (answer.data.ok) return answer.data
  if (answer.data.error === 'bad_key') throw new Error('The script did not accept the key.')
  throw new Error('The script could not read Gmail. Open it and run checkSetup to see why.')
}

export async function addEmailBox(): Promise<string> {
  const id = crypto.randomUUID()
  // Counted and added in one transaction, so a double tap can't pass the limit.
  await db.transaction('rw', [db.emailBoxes], async () => {
    const count = await db.emailBoxes.count()
    if (count >= MAX_EMAIL_BOXES) throw new Error(`You can add up to ${MAX_EMAIL_BOXES} Gmail accounts.`)
    await db.emailBoxes.add({ id, name: `E-mail ${count + 1}`, senders: [], createdAt: Date.now() })
  })
  return id
}

export async function renameEmailBox(id: string, name: string): Promise<void> {
  const trimmed = name.trim().slice(0, 60)
  if (trimmed) await db.emailBoxes.update(id, { name: trimmed })
}

/** Add an address to the list written into this mailbox's script. */
export async function addSender(id: string, input: string): Promise<void> {
  const sender = parseSender(input)
  if (!sender) throw new Error('Enter only the address, like payments@bank.com.')
  await db.transaction('rw', [db.emailBoxes], async () => {
    const box = await db.emailBoxes.get(id)
    if (!box || box.senders.includes(sender)) return
    if (box.senders.length >= MAX_SENDERS) throw new Error(`You can add up to ${MAX_SENDERS} addresses for each Gmail.`)
    await db.emailBoxes.update(id, { senders: [...box.senders, sender] })
  })
}

export async function removeSender(id: string, sender: string): Promise<void> {
  await db.emailBoxes.where('id').equals(id).modify((box) => {
    box.senders = box.senders.filter((s) => s !== sender)
  })
}

/** Test the script and save the connection. Only e-mails received from now on are imported. */
export async function connectEmailBox(id: string, input: EmailConnection): Promise<void> {
  const parsed = EmailConnectionSchema.safeParse(input)
  if (!parsed.success) throw new Error(parsed.error.issues[0]!.message)
  const { url, key } = parsed.data
  // The same script twice would add every movement twice.
  const other = await db.emailBoxes.filter((b) => b.id !== id && b.url === url).first()
  if (other) throw new Error(`"${other.name}" already uses this script. Each Gmail account needs its own.`)
  const now = Date.now()
  await requestPage(parsed.data, now)
  await db.emailBoxes.update(id, { url, key, connectedAt: now, syncedAt: now, error: undefined })
}

/** Forget the script but keep the name and senders. Transactions already saved stay. */
export async function disconnectEmailBox(id: string): Promise<void> {
  await db.emailBoxes.update(id, { url: undefined, key: undefined, connectedAt: undefined, syncedAt: undefined, error: undefined })
}

export async function removeEmailBox(id: string): Promise<void> {
  await db.transaction('rw', [db.emailBoxes, db.emailSeen], async () => {
    await db.emailBoxes.delete(id)
    await db.emailSeen.where('id').startsWith(`${id}:`).delete()
  })
}

export interface SyncResult {
  added: number
  /** Mailboxes that could not be read. The reason is stored on each one. */
  failed: number
}

let syncing: Promise<SyncResult> | undefined
let lastAttempt = -Infinity

/**
 * Bring new bank e-mails from every connected mailbox into the capture inbox.
 * Runs at most once a minute unless `force` is set, and one at a time.
 */
export function syncEmails({ force = false } = {}): Promise<SyncResult> {
  if (syncing) return syncing
  if (!force && Math.abs(Date.now() - lastAttempt) < MIN_INTERVAL) return Promise.resolve({ added: 0, failed: 0 })
  syncing = syncAll().finally(() => {
    syncing = undefined
  })
  return syncing
}

async function syncAll(): Promise<SyncResult> {
  const boxes = await db.emailBoxes.filter((b) => Boolean(b.url && b.key)).toArray()
  if (boxes.length === 0) return { added: 0, failed: 0 }
  lastAttempt = Date.now()
  // One mailbox failing must not hold back the others.
  const results = await Promise.allSettled(boxes.map(syncBox))
  await classifyPendingEmails()
  return {
    added: results.reduce((sum, r) => sum + (r.status === 'fulfilled' ? r.value : 0), 0),
    failed: results.filter((r) => r.status === 'rejected').length,
  }
}

async function syncBox(box: EmailBox): Promise<number> {
  const startedAt = Date.now()
  const connectedAt = box.connectedAt ?? startedAt
  // The user may disconnect, remove or connect again while a request is running.
  const stillConnected = async () => {
    const now = await db.emailBoxes.get(box.id)
    return now?.key === box.key && now?.url === box.url && now?.connectedAt === box.connectedAt
  }
  try {
    const connection = EmailConnectionSchema.parse({ url: box.url, key: box.key })
    const messages = await fetchSince(connection, Math.max(connectedAt, (box.syncedAt ?? connectedAt) - OVERLAP))
    let added = 0
    for (const message of messages) {
      if (message.receivedAt < connectedAt) continue
      const seenId = `${box.id}:${message.id}`
      const id = await db.transaction('rw', [db.emailBoxes, db.emailSeen, db.captures], async () => {
        // Stored together: a message is never marked as seen without its capture, or added twice.
        if (!(await stillConnected()) || (await db.emailSeen.get(seenId))) return undefined
        await db.emailSeen.add({ id: seenId, seenAt: startedAt })
        return storeCapture({ origin: 'email', text: message.text, sourceApp: message.from, receivedAt: message.receivedAt })
      })
      if (id) added++
    }
    await db.transaction('rw', [db.emailBoxes, db.emailSeen], async () => {
      if (!(await stillConnected())) return
      await db.emailBoxes.update(box.id, { syncedAt: startedAt, error: undefined })
      await db.emailSeen.where('seenAt').below(startedAt - KEEP_SEEN).filter((m) => m.id.startsWith(`${box.id}:`)).delete()
    })
    return added
  } catch (err) {
    // The position stays where it was, so the next sync asks for the same messages.
    await db.transaction('rw', [db.emailBoxes], async () => {
      if (await stillConnected()) await db.emailBoxes.update(box.id, { error: err instanceof Error ? err.message : String(err) })
    })
    throw err
  }
}

/** Every new message, oldest first, so the duplicate and transfer rules see them in order. */
async function fetchSince(connection: EmailConnection, since: number): Promise<Message[]> {
  const found: Message[] = []
  let pageToken: string | undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const answer = await requestPage(connection, since, pageToken)
    for (const raw of answer.messages) {
      const message = MessageSchema.safeParse(raw)
      if (message.success) found.push(message.data)
    }
    pageToken = answer.nextPageToken
    if (!pageToken) return found.sort((a, b) => a.receivedAt - b.receivedAt)
  }
  throw new Error('The script returned too many pages.')
}
