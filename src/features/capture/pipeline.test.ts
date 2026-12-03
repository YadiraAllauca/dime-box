import { db } from '@/db/db'
import { setSetting } from '@/db/settings'
import type { CaptureSuggestion } from '@/domain/types'
import { classifyCapture, ingest, ingestImage, undoAutoHandled } from './pipeline'

const classifyText = vi.fn<() => Promise<CaptureSuggestion>>()
const extractFromImage = vi.fn<() => Promise<Array<{ line: string; suggestion: CaptureSuggestion }>>>()
vi.mock('@/features/ai/classifier', () => ({ classifyText: () => classifyText(), extractFromImage: () => extractFromImage() }))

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

describe('screenshot captures', () => {
  it('creates one capture per transaction and flags duplicates', async () => {
    const category = (await db.categories.where('kind').equals('expense').first())!
    const account = (await db.accounts.toCollection().first())!
    const date = new Date(2026, 11, 2, 12).getTime()
    await db.transactions.add({ id: 'old', type: 'expense', amount: 1_000, accountId: account.id, categoryId: category.id, date, source: 'manual', createdAt: 0, updatedAt: 0 })
    const tx = (amount: number, payee: string): CaptureSuggestion => ({ isTransaction: true, type: 'expense', amount, payee, categoryId: category.id, date, confidence: 0.95 })
    extractFromImage.mockResolvedValueOnce([
      { line: 'Starbucks -10.00', suggestion: tx(1_000, 'Starbucks') },
      { line: 'Shell -40.00', suggestion: tx(4_000, 'Shell') },
      { line: 'Shell -40.00', suggestion: tx(4_000, 'Shell') },
    ])

    const id = await ingestImage({ mediaType: 'image/jpeg', data: 'aGVsbG8gd29ybGQgaW1hZ2U=' })
    await classifyCapture(id)

    const captures = await db.captures.toArray()
    expect(captures).toHaveLength(3)
    expect(captures.every((c) => c.image === undefined)).toBe(true)
    const byText = captures.map((c) => [c.text, c.status, c.reviewReason ?? ''])
    expect(byText).toEqual(
      expect.arrayContaining([
        ['Starbucks -10.00', 'suggested', 'Possible duplicate'],
        ['Shell -40.00', 'accepted', ''],
        ['Shell -40.00', 'suggested', 'Possible duplicate'],
      ]),
    )
    expect(await db.transactions.count()).toBe(2)
  })

  it('rejects invalid image data', async () => {
    await expect(ingestImage({ mediaType: 'image/jpeg', data: 'not base64!' })).rejects.toHaveProperty('name', 'ZodError')
  })
})
