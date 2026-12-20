import { db } from '@/db/db'
import { setSetting } from '@/db/settings'
import { accountBalance } from '@/domain/ledger'
import type { CaptureSuggestion } from '@/domain/types'
import { classifyCapture, ingest, ingestImage, undoAutoHandled } from './pipeline'

type Found = Array<{ line: string; suggestion: CaptureSuggestion }>
const extractTransactions = vi.fn<() => Promise<Found>>()
vi.mock('@/features/ai/classifier', () => ({ extractTransactions: () => extractTransactions() }))
const mockOne = (s: CaptureSuggestion) => extractTransactions.mockResolvedValueOnce([{ line: s.payee ?? "x", suggestion: s }])

beforeEach(async () => {
  await db.delete()
  await db.open()
  await setSetting('anthropicApiKey', 'sk-test')
  await setSetting('aiAutoClassify', false) // classify explicitly in tests
})

async function capture(suggestion: Partial<CaptureSuggestion>) {
  const category = (await db.categories.where('kind').equals('expense').first())!
  mockOne({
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

  it('saves a captured expense even when it leaves cash below zero', async () => {
    const { id } = await capture({ amount: 2_200 })
    const tx = (await db.transactions.get((await db.captures.get(id))!.transactionId!))!
    const account = (await db.accounts.get(tx.accountId))!
    expect(account).toMatchObject({ kind: 'cash', initialBalance: 0 })
    expect(accountBalance(account, await db.transactions.toArray())).toBe(-2_200)
  })

  it('leaves unclear captures for review', async () => {
    const { id } = await capture({ confidence: 0.5 })
    expect(await db.captures.get(id)).toMatchObject({ status: 'suggested', reviewReason: 'Low confidence' })
    expect(await db.transactions.count()).toBe(0)
  })

  it('keeps a whole e-mail for review but notes only its line on the transaction', async () => {
    const category = (await db.categories.where('kind').equals('income').first())!
    const email = 'Dear customer,\nYou received a transfer of $50.00 from John Doe.\nThis is an automated message, please do not reply.\nPrivacy notice: ...'
    extractTransactions.mockResolvedValueOnce([
      { line: 'Transfer of $50.00 from John Doe', suggestion: { isTransaction: true, type: 'income', amount: 5_000, payee: 'John Doe', categoryId: category.id, confidence: 0.95 } },
    ])
    const id = await ingest({ origin: 'email', text: email, sourceApp: 'alerts@bank.com' })
    await classifyCapture(id)

    const item = (await db.captures.get(id))!
    expect(item).toMatchObject({ status: 'accepted', text: email, note: 'Transfer of $50.00 from John Doe' })
    expect((await db.transactions.get(item.transactionId!))?.note).toBe('Transfer of $50.00 from John Doe')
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
    extractTransactions.mockResolvedValueOnce([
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

describe('several transactions in one text', () => {
  it('splits a dictated sentence into grouped captures on their own accounts', async () => {
    const expense = (await db.categories.where('kind').equals('expense').first())!
    const income = (await db.categories.where('kind').equals('income').first())!
    const cash = (await db.accounts.toCollection().first())!
    await db.accounts.add({ id: 'visa', name: 'Visa', kind: 'card', currency: 'USD', initialBalance: 0, archived: false, createdAt: 0 })
    const sug = (p: Partial<CaptureSuggestion>): CaptureSuggestion => ({ isTransaction: true, type: 'expense', amount: 0, confidence: 0.95, ...p })
    extractTransactions.mockResolvedValueOnce([
      { line: '25 on lunch with the visa', suggestion: sug({ amount: 2_500, categoryId: expense.id, accountId: 'visa' }) },
      { line: '10 on a taxi in cash', suggestion: sug({ amount: 1_000, categoryId: expense.id, accountId: cash.id }) },
      { line: 'got paid 500', suggestion: sug({ type: 'income', amount: 50_000, categoryId: income.id }) },
      { line: 'moved 100 to the visa', suggestion: sug({ type: 'transfer', amount: 10_000, accountId: cash.id, toAccountId: 'visa' }) },
    ])
    const id = await ingest({ origin: 'voice', text: '25 on lunch with the visa, 10 on a taxi in cash, got paid 500 and moved 100 to the visa' })
    await classifyCapture(id)

    const captures = await db.captures.toArray()
    expect(captures).toHaveLength(4)
    expect(captures.filter((c) => c.groupId === id)).toHaveLength(3)
    expect(captures.every((c) => c.status === 'accepted' && c.origin === 'voice')).toBe(true)
    const txs = (await db.transactions.toArray()).map((t) => `${t.type}:${t.amount}:${t.accountId}${t.toAccountId ? '>' + t.toAccountId : ''}`).sort()
    expect(txs).toEqual([`expense:1000:${cash.id}`, 'expense:2500:visa', `income:50000:${cash.id}`, `transfer:10000:${cash.id}>visa`].sort())
  })

  it('dismisses text with no transactions', async () => {
    extractTransactions.mockResolvedValueOnce([])
    const id = await ingest({ origin: 'paste', text: 'Your verification code is 482913' })
    await classifyCapture(id)
    expect(await db.captures.get(id)).toMatchObject({ status: 'dismissed', autoHandled: true })
  })
})

describe('transfers between own accounts', () => {
  const at = new Date(2026, 11, 3, 10).getTime()
  const sug = (p: Partial<CaptureSuggestion>): CaptureSuggestion => ({ isTransaction: true, type: 'expense', amount: 10_000, date: at, confidence: 0.95, ...p })

  async function setup() {
    const expense = (await db.categories.where('kind').equals('expense').first())!
    const income = (await db.categories.where('kind').equals('income').first())!
    for (const id of ['checking', 'savings']) {
      await db.accounts.add({ id, name: id, kind: 'bank', currency: 'USD', initialBalance: 0, archived: false, createdAt: 0 })
    }
    const sent = sug({ categoryId: expense.id, accountId: 'checking', payee: 'Transfer sent' })
    const received = sug({ type: 'income', categoryId: income.id, accountId: 'savings' })
    return { sent, received }
  }

  async function notify(text: string, suggestion: CaptureSuggestion) {
    mockOne(suggestion)
    const id = await ingest({ origin: 'notification', text, sourceApp: 'Bank', receivedAt: at })
    await classifyCapture(id)
    return id
  }

  it('turns the two notifications into one transfer and undoes both together', async () => {
    const { sent, received } = await setup()
    const a = await notify('You sent $100.00 from account 1234', sent)
    const b = await notify('You received $100.00 in account 5678', received)

    const txs = await db.transactions.toArray()
    expect(txs).toHaveLength(1)
    expect(txs[0]).toMatchObject({ type: 'transfer', amount: 10_000, accountId: 'checking', toAccountId: 'savings', source: 'capture' })
    expect(txs[0]).not.toHaveProperty('categoryId')
    expect(txs[0]).not.toHaveProperty('payee')
    expect(txs[0]!.note).toBe('You sent $100.00 from account 1234\nYou received $100.00 in account 5678')
    const [first, second] = [(await db.captures.get(a))!, (await db.captures.get(b))!]
    expect(first).toMatchObject({ status: 'accepted', transactionId: txs[0]!.id, autoNote: 'Merged into a transfer' })
    expect(second).toMatchObject({ status: 'accepted', transactionId: txs[0]!.id, autoHandled: true, receivedAt: at })

    await undoAutoHandled(second)
    expect(await db.transactions.count()).toBe(0)
    for (const id of [a, b]) {
      const c = (await db.captures.get(id))!
      expect(c).toMatchObject({ status: 'suggested', autoHandled: false, reviewReason: 'Undone' })
      expect(c.transactionId).toBeUndefined()
      expect(c.autoNote).toBeUndefined()
    }
  })

  it('matches both sides when they are classified at the same time', async () => {
    const { sent, received } = await setup()
    mockOne(sent)
    mockOne(received)
    const a = await ingest({ origin: 'notification', text: 'You sent $100.00 from account 1234', receivedAt: at })
    const b = await ingest({ origin: 'notification', text: 'You received $100.00 in account 5678', receivedAt: at })
    await Promise.all([classifyCapture(a), classifyCapture(b)])
    const txs = await db.transactions.toArray()
    expect(txs.map((t) => t.type)).toEqual(['transfer'])
  })

  it('ignores the second notification when the transfer is already recorded', async () => {
    const { received } = await setup()
    await db.transactions.add({ id: 'tr', type: 'transfer', amount: 10_000, accountId: 'checking', toAccountId: 'savings', date: at, source: 'manual', createdAt: 0, updatedAt: 0 })
    const id = await notify('You received $100.00 in account 5678', received)
    expect(await db.transactions.count()).toBe(1)
    const item = (await db.captures.get(id))!
    expect(item).toMatchObject({ status: 'dismissed', autoHandled: true, autoNote: 'Already recorded as a transfer' })

    await undoAutoHandled(item)
    expect(await db.transactions.count()).toBe(1)
    expect((await db.captures.get(id))?.status).toBe('suggested')
  })

  it('leaves a manual expense alone', async () => {
    const { received } = await setup()
    const expense = (await db.categories.where('kind').equals('expense').first())!
    await db.transactions.add({ id: 'm', type: 'expense', amount: 10_000, accountId: 'checking', categoryId: expense.id, date: at, source: 'manual', createdAt: 0, updatedAt: 0 })
    await notify('You received $100.00 in account 5678', received)
    expect((await db.transactions.toArray()).map((t) => t.type).sort()).toEqual(['expense', 'income'])
  })
})
