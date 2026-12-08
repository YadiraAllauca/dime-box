import { z } from 'zod'
import { db } from '@/db/db'
import { DEFAULT_SETTINGS, getSettings, type Settings } from '@/db/settings'
import { classifyIfEnabled, IncomingCaptureSchema, storeCapture } from './pipeline'

/**
 * Bank e-mails, read through the user's own Google Apps Script
 * (`docs/email-capture/`). The script picks the messages; this side asks for
 * the new ones and stores each once as a capture.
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

async function putSettings(values: Partial<Settings>) {
  await db.settings.bulkPut(Object.entries(values).map(([key, value]) => ({ key, value })))
}

/** Test the script and save the connection. Only e-mails received from now on are imported. */
export async function connectEmail(input: EmailConnection): Promise<void> {
  const parsed = EmailConnectionSchema.safeParse(input)
  if (!parsed.success) throw new Error(parsed.error.issues[0]!.message)
  const now = Date.now()
  await requestPage(parsed.data, now)
  await putSettings({ emailScriptUrl: parsed.data.url, emailScriptKey: parsed.data.key, emailConnectedAt: now, emailSyncedAt: now, emailSyncError: '' })
}

/** Forget the script. Transactions already saved stay. */
export async function disconnectEmail(): Promise<void> {
  const { emailScriptUrl, emailScriptKey, emailConnectedAt, emailSyncedAt, emailSyncError } = DEFAULT_SETTINGS
  await putSettings({ emailScriptUrl, emailScriptKey, emailConnectedAt, emailSyncedAt, emailSyncError })
}

let syncing: Promise<number> | undefined
let lastAttempt = -Infinity

/**
 * Bring new bank e-mails into the capture inbox. Returns how many were added.
 * Runs at most once a minute unless `force` is set, and one at a time.
 */
export function syncEmails({ force = false } = {}): Promise<number> {
  if (syncing) return syncing
  if (!force && Math.abs(Date.now() - lastAttempt) < MIN_INTERVAL) return Promise.resolve(0)
  syncing = syncOnce().finally(() => {
    syncing = undefined
  })
  return syncing
}

async function syncOnce(): Promise<number> {
  const settings = await getSettings()
  const connection = EmailConnectionSchema.safeParse({ url: settings.emailScriptUrl, key: settings.emailScriptKey })
  if (!connection.success) return 0
  const startedAt = Date.now()
  lastAttempt = startedAt
  // The user may disconnect or connect again while a request is running.
  const stillConnected = async () => {
    const now = await getSettings()
    return now.emailScriptKey === settings.emailScriptKey && now.emailConnectedAt === settings.emailConnectedAt
  }
  try {
    const messages = await fetchSince(connection.data, Math.max(settings.emailConnectedAt, settings.emailSyncedAt - OVERLAP))
    let added = 0
    for (const message of messages) {
      if (message.receivedAt < settings.emailConnectedAt) continue
      const id = await db.transaction('rw', [db.settings, db.emailSeen, db.captures], async () => {
        // Stored together: a message is never marked as seen without its capture, or added twice.
        if (!(await stillConnected()) || (await db.emailSeen.get(message.id))) return undefined
        await db.emailSeen.add({ id: message.id, seenAt: startedAt })
        return storeCapture({ origin: 'email', text: message.text, sourceApp: message.from, receivedAt: message.receivedAt })
      })
      if (!id) continue
      added++
      await classifyIfEnabled(id)
    }
    await db.transaction('rw', [db.settings, db.emailSeen], async () => {
      if (!(await stillConnected())) return
      await putSettings({ emailSyncedAt: startedAt, emailSyncError: '' })
      await db.emailSeen.where('seenAt').below(startedAt - KEEP_SEEN).delete()
    })
    return added
  } catch (err) {
    // The position stays where it was, so the next sync asks for the same messages.
    await db.transaction('rw', [db.settings], async () => {
      if (await stillConnected()) await putSettings({ emailSyncError: err instanceof Error ? err.message : String(err) })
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
