import { db } from '@/db/db'
import { setSetting } from '@/db/settings'
import type { CaptureSuggestion } from '@/domain/types'
import { classifyCapture, ingest, ingestBatch, undoAutoHandled } from './pipeline'

const classifyText = vi.fn<() => Promise<CaptureSuggestion>>()
vi.mock('@/features/ai/classifier', () => ({ classifyText: () => classifyText() }))

beforeEach(async () => {
  await db.delete()
  await db.open()
  await setSetting('anthropicApiKey', 'sk-test')
  await setSetting('aiAutoClassify', false) // classify explicitly in tests
})

async function capture(suggestion: Partial<CaptureSuggestion>) {
  const category = (await db.categories.where('kind').equals('expense').first())!
  classifyText.mockResolvedValueOnce({
    isTransaction: true,
    type: 'expense',
    amount: 2_499,
    payee: 'Megogo',
    categoryId: category.id,
    confidence: 0.95,
    ...suggestion,
  })
  const id = await ingest({ origin: 'paste', text: 'You paid $24.99 at Megogo' })
  await classifyCapture(id)
  return { id, category }
}

describe('auto-save pipeline', () => {
  it('saves confident captures without review and can undo', async () => {
    const { id } = await capture({})
    const item = (await db.captures.get(id))!
    expect(item).toMatchObject({ status: 'accepted', autoHandled: true })
    const tx = (await db.transactions.get(item.transactionId!))!
    expect(tx).toMatchObject({ amount: 2_499, type: 'expense', payee: 'Megogo', source: 'capture' })

    await undoAutoHandled(item)
    expect(await db.transactions.count()).toBe(0)
    expect(await db.captures.get(id)).toMatchObject({ status: 'suggested', autoHandled: false })
  })

  it('leaves unclear captures for review', async () => {
    const { id } = await capture({ confidence: 0.5 })
    expect(await db.captures.get(id)).toMatchObject({ status: 'suggested', reviewReason: 'Low confidence' })
    expect(await db.transactions.count()).toBe(0)
  })

  it('respects the setting', async () => {
    await setSetting('autoSaveCaptures', false)
    const { id } = await capture({})
    expect((await db.captures.get(id))?.status).toBe('suggested')
    expect(await db.transactions.count()).toBe(0)
  })
})

describe('ingestBatch', () => {
  it('skips messages captured in the last 7 days', async () => {
    await ingest({ origin: 'notification', text: 'Paid $5 at Starbucks' })
    const r = await ingestBatch(['paid  $5 at starbucks', 'Paid $40 at Shell'])
    expect(r.duplicates).toBe(1)
    expect(r.ids).toHaveLength(1)
    expect(await db.captures.count()).toBe(2)
  })
})
