import { db } from '@/db/db'
import { setSetting } from '@/db/settings'

const native = vi.hoisted(() => ({
  platform: 'android',
  drain: vi.fn<() => Promise<unknown>>(),
  ack: vi.fn<(o: { ids: string[] }) => Promise<void>>(async () => {}),
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => native.platform },
  registerPlugin: () => ({ drain: native.drain, ack: native.ack }),
}))

import { drainNotifications } from './native'

const posted = new Date(2026, 11, 3, 9, 30).getTime()
const queued = (p: object) => ({ id: 'n1', packageName: 'com.bank', appLabel: 'My Bank', text: 'You paid $24.99 at Megogo', postedAt: posted, ...p })

beforeEach(async () => {
  await db.delete()
  await db.open()
  await setSetting('aiAutoClassify', false)
  native.platform = 'android'
  native.drain.mockReset()
  native.ack.mockClear()
})

describe('drainNotifications', () => {
  it('stores each notification with its app and post time, then acknowledges it', async () => {
    native.drain.mockResolvedValueOnce({ items: [queued({}), queued({ id: 'n2', appLabel: undefined, text: 'You received $100.00', postedAt: posted + 60_000 })] })
    expect(await drainNotifications()).toBe(2)
    const captures = await db.captures.orderBy('receivedAt').toArray()
    expect(captures).toHaveLength(2)
    expect(captures[0]).toMatchObject({ origin: 'notification', sourceApp: 'My Bank', text: 'You paid $24.99 at Megogo', receivedAt: posted, status: 'pending' })
    expect(captures.map((c) => c.sourceApp).sort()).toEqual(['My Bank', 'com.bank'])
    expect(native.ack).toHaveBeenCalledWith({ ids: ['n1', 'n2'] })
  })

  it('skips unusable items without blocking the rest', async () => {
    native.drain.mockResolvedValueOnce({ items: [queued({ id: 'short', text: 'ok' }), { nonsense: true }, queued({ id: 'good' })] })
    expect(await drainNotifications()).toBe(1)
    expect(await db.captures.count()).toBe(1)
    // The too-short one is dropped for good; the shapeless one has no id to acknowledge.
    expect(native.ack).toHaveBeenCalledWith({ ids: ['short', 'good'] })
  })

  it('rejects a payload that is not a queue and stores nothing', async () => {
    native.drain.mockResolvedValueOnce({ items: 'nope' })
    await expect(drainNotifications()).rejects.toHaveProperty('name', 'ZodError')
    expect(await db.captures.count()).toBe(0)
    expect(native.ack).not.toHaveBeenCalled()
  })

  it('runs one drain at a time', async () => {
    native.drain.mockResolvedValue({ items: [queued({})] })
    const [a, b] = await Promise.all([drainNotifications(), drainNotifications()])
    expect([a, b]).toEqual([1, 1])
    expect(native.drain).toHaveBeenCalledTimes(1)
    expect(await db.captures.count()).toBe(1)
  })

  it('does nothing outside the Android app', async () => {
    native.platform = 'web'
    expect(await drainNotifications()).toBe(0)
    expect(native.drain).not.toHaveBeenCalled()
  })
})
