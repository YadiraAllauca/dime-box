import { db } from '@/db/db'
import { setSetting } from '@/db/settings'
import { parseAmount } from '@/domain/money'

const URL_OK = 'https://script.google.com/macros/s/AKfy-test_1/exec'
const KEY = 'k'.repeat(64)
const T0 = new Date(2026, 11, 7, 12, 0).getTime()
const MIN = 60_000
const DAY = 86_400_000

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
const reply = (body: unknown) => new Response(JSON.stringify(body))
const message = (p: object = {}) => ({ id: 'm1', from: 'alerts@bank.test', receivedAt: T0 + MIN, text: 'Pagaste $5,00 a Tienda Inventada', ...p })
const page = (messages: unknown[], nextPageToken?: string) => reply({ ok: true, messages, nextPageToken })
const sent = (call: number) => JSON.parse(fetchMock.mock.calls[call]![1].body as string) as { key: string; since: number; pageToken?: string }

const extract = vi.hoisted(() => vi.fn<(input: object) => Promise<object[]>>())
vi.mock('@/features/ai/classifier', () => ({ extractTransactions: extract }))

let email: typeof import('./email')

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: T0 })
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  // A fresh module has no memory of the last attempt.
  vi.resetModules()
  vi.doMock('@/db/db', () => ({ db }))
  email = await import('./email')
  await db.delete()
  await db.open()
  await setSetting('aiAutoClassify', false)
  box = await email.addEmailBox()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

let box: string
const stored = () => db.emailBoxes.get(box)

async function connected() {
  fetchMock.mockResolvedValueOnce(page([]))
  await email.connectEmailBox(box, { url: URL_OK, key: KEY })
  fetchMock.mockReset()
  vi.setSystemTime(T0 + 10 * MIN)
}

describe('connectEmailBox', () => {
  it('tests the script, keeps the key out of the URL and headers, and saves', async () => {
    fetchMock.mockResolvedValueOnce(page([]))
    await email.connectEmailBox(box, { url: ` ${URL_OK} `, key: KEY })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe(URL_OK)
    expect(init.headers).toBeUndefined()
    expect(sent(0).key).toBe(KEY)
    expect(await stored()).toMatchObject({ url: URL_OK, key: KEY, connectedAt: T0, syncedAt: T0 })
  })

  it.each(['https://evil.test/macros/s/x/exec', 'http://script.google.com/macros/s/x/exec', 'https://script.google.com.evil.test/macros/s/x/exec', `${URL_OK}?a=1`])('sends nothing to %s', async (url) => {
    await expect(email.connectEmailBox(box, { url, key: KEY })).rejects.toThrow('The URL must look like')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('saves nothing when the key is rejected', async () => {
    fetchMock.mockResolvedValueOnce(reply({ ok: false, error: 'bad_key' }))
    await expect(email.connectEmailBox(box, { url: URL_OK, key: KEY })).rejects.toThrow('did not accept the key')
    expect((await stored())?.key).toBeUndefined()
  })
})

describe('syncEmails', () => {
  it('does nothing when not connected', async () => {
    expect((await email.syncEmails()).added).toBe(0)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('stores a message once, with its sender and time', async () => {
    await connected()
    fetchMock.mockImplementation(async () => page([message()]))
    expect((await email.syncEmails()).added).toBe(1)
    expect((await email.syncEmails({ force: true })).added).toBe(0)
    expect(await db.captures.toArray()).toEqual([expect.objectContaining({ origin: 'email', sourceApp: 'alerts@bank.test', receivedAt: T0 + MIN, status: 'pending' })])
    expect((await stored())?.syncedAt).toBe(T0 + 10 * MIN)
  })

  it('classifies e-mails that arrived before the API key was added, telling Claude who sent them', async () => {
    await connected()
    await setSetting('aiAutoClassify', true)
    fetchMock.mockImplementation(async () => page([message({ text: 'Recibiste $5,00' })]))
    await email.syncEmails()
    expect(extract).not.toHaveBeenCalled()

    const deuna = { id: 'deuna', name: 'Deuna', kind: 'bank' as const, currency: 'USD', initialBalance: 0, archived: false, createdAt: 0 }
    await db.accounts.add(deuna)
    extract.mockResolvedValue([{ line: 'x', suggestion: { isTransaction: true, type: 'income', amount: 500, accountId: 'deuna', confidence: 0.95 } }])
    await setSetting('anthropicApiKey', 'test')
    await email.syncEmails({ force: true })
    await vi.waitFor(async () => expect(await db.transactions.toArray()).toEqual([expect.objectContaining({ type: 'income', amount: 500, accountId: 'deuna' })]))
    expect(extract).toHaveBeenCalledTimes(1)
    expect(extract.mock.calls[0]![0]).toEqual({ text: 'Recibiste $5,00', sender: 'alerts@bank.test' })
  })

  it('never imports messages from before the connection', async () => {
    await connected()
    fetchMock.mockResolvedValueOnce(page([message({ receivedAt: T0 - 1 })]))
    expect((await email.syncEmails()).added).toBe(0)
    expect(sent(0).since).toBe(T0)
  })

  it('asks again for the last day once that is after the connection', async () => {
    await connected()
    await db.emailBoxes.update(box, { syncedAt: T0 + 3 * DAY })
    fetchMock.mockResolvedValueOnce(page([]))
    await email.syncEmails()
    expect(sent(0).since).toBe(T0 + 2 * DAY)
  })

  it('reads every page and stores oldest first, skipping unusable items', async () => {
    await connected()
    const order: string[] = []
    const hook = (_: unknown, item: { text: string }) => void order.push(item.text)
    db.captures.hook('creating', hook)
    fetchMock.mockResolvedValueOnce(page([message({ id: 'new', text: 'newest', receivedAt: T0 + 3 * MIN }), { nonsense: true }], 'p2'))
    fetchMock.mockResolvedValueOnce(page([message({ id: 'old', text: 'oldest' })]))
    expect((await email.syncEmails()).added).toBe(2)
    db.captures.hook('creating').unsubscribe(hook)
    expect(sent(1).pageToken).toBe('p2')
    expect(order).toEqual(['oldest', 'newest'])
  })

  it('keeps its position when a page fails, and catches up later', async () => {
    await connected()
    fetchMock.mockResolvedValueOnce(page([message()], 'p2')).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await email.syncEmails()).toEqual({ added: 0, failed: 1 })
    expect(await stored()).toMatchObject({ syncedAt: T0, error: expect.stringContaining('could not be reached') })
    fetchMock.mockResolvedValueOnce(page([message()]))
    expect((await email.syncEmails({ force: true })).added).toBe(1)
    expect((await stored())?.error).toBeUndefined()
  })

  it('explains an answer that is not from the script', async () => {
    await connected()
    fetchMock.mockResolvedValueOnce(new Response('<html>Sign in</html>'))
    expect((await email.syncEmails()).failed).toBe(1)
    expect((await stored())?.error).toContain('unexpected answer')
  })

  it('waits a minute between automatic syncs and runs one at a time', async () => {
    await connected()
    fetchMock.mockImplementation(async () => page([message()]))
    expect(await Promise.all([email.syncEmails(), email.syncEmails()])).toEqual([{ added: 1, failed: 0 }, { added: 1, failed: 0 }])
    await email.syncEmails()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    vi.setSystemTime(T0 + 12 * MIN)
    await email.syncEmails()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('stores nothing if the user disconnects while it runs', async () => {
    await connected()
    fetchMock.mockImplementationOnce(async () => {
      await email.disconnectEmailBox(box)
      return page([message()])
    })
    expect((await email.syncEmails()).added).toBe(0)
    expect(await db.captures.count()).toBe(0)
    expect((await stored())?.key).toBeUndefined()
  })
})

describe('several mailboxes', () => {
  const URL_2 = 'https://script.google.com/macros/s/second/exec'
  const KEY_2 = 'z'.repeat(64)

  it('reads each with its own script, and one failing does not stop the other', async () => {
    await connected()
    vi.setSystemTime(T0)
    const second = await email.addEmailBox()
    fetchMock.mockResolvedValueOnce(page([]))
    await email.connectEmailBox(second, { url: URL_2, key: KEY_2 })
    fetchMock.mockReset()
    fetchMock.mockImplementation(async (url) => {
      if (url === URL_OK) throw new TypeError('Failed to fetch')
      return page([message()])
    })
    expect(await email.syncEmails({ force: true })).toEqual({ added: 1, failed: 1 })
    expect((await stored())?.error).toBeTruthy()
    expect((await db.emailBoxes.get(second))?.error).toBeUndefined()
    // The same message id in another mailbox is another message.
    fetchMock.mockImplementation(async () => page([message()]))
    expect(await email.syncEmails({ force: true })).toEqual({ added: 1, failed: 0 })
    expect(new Set(fetchMock.mock.calls.map(([url], i) => `${url} ${sent(i).key}`))).toEqual(new Set([`${URL_OK} ${KEY}`, `${URL_2} ${KEY_2}`]))
  })

  it('allows three accounts at most, even when tapped at once', async () => {
    const taps = await Promise.allSettled([1, 2, 3, 4].map(() => email.addEmailBox()))
    expect(taps.filter((t) => t.status === 'fulfilled')).toHaveLength(2)
    expect(await db.emailBoxes.count()).toBe(3)
    await expect(email.addEmailBox()).rejects.toThrow('up to 3 Gmail accounts')
    await email.removeEmailBox(box)
    await email.addEmailBox()
    expect(await db.emailBoxes.count()).toBe(3)
  })

  it('allows three senders in each account', async () => {
    const other = await email.addEmailBox()
    for (const name of ['a', 'b', 'c']) await email.addSender(box, `${name}@bank.test`)
    await expect(email.addSender(box, 'd@bank.test')).rejects.toThrow('up to 3 addresses')
    await email.addSender(box, 'A@bank.test') // already there: nothing to add, nothing to refuse
    expect((await stored())?.senders).toEqual(['a@bank.test', 'b@bank.test', 'c@bank.test'])
    await email.addSender(other, 'd@bank.test')
    expect((await db.emailBoxes.get(other))?.senders).toEqual(['d@bank.test'])
  })

  it('refuses the same script twice', async () => {
    await connected()
    await expect(email.connectEmailBox(await email.addEmailBox(), { url: URL_OK, key: KEY })).rejects.toThrow('already uses this script')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

it('reads both ways banks write an amount', () => {
  expect(parseAmount('$5,00')).toBe(500)
  expect(parseAmount('$40.00')).toBe(4000)
})
