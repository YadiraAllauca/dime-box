import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/db/db'
import { setSetting } from '@/db/settings'
import type { CaptureSuggestion } from '@/domain/types'
import { CaptureOutcome } from './CaptureOutcome'
import { CapturePage } from './CapturePage'
import { assignAccount, classifyCapture, ingest, ingestImage } from './pipeline'

const extractTransactions = vi.fn<() => Promise<Array<{ line: string; suggestion: CaptureSuggestion }>>>()
vi.mock('@/features/ai/classifier', () => ({ extractTransactions: () => extractTransactions() }))

const image = { mediaType: 'image/jpeg' as const, data: 'aGVsbG8gd29ybGQgaW1hZ2U=' }
let categoryId: string

beforeEach(async () => {
  await db.delete()
  await db.open()
  await setSetting('anthropicApiKey', 'sk-test')
  await setSetting('aiAutoClassify', false) // classify explicitly in tests
  for (const [id, name] of [['visa', 'Visa'], ['bank', 'Bank']] as const) {
    await db.accounts.add({ id, name, kind: 'bank', currency: 'USD', initialBalance: 0, archived: false, createdAt: Date.now() })
  }
  categoryId = (await db.categories.where('kind').equals('expense').first())!.id
})

const row = (payee: string, amount: number, p: Partial<CaptureSuggestion> = {}) => ({
  line: payee,
  suggestion: { isTransaction: true, type: 'expense' as const, amount, payee, categoryId, confidence: 0.95, ...p },
})

async function read(...rows: ReturnType<typeof row>[]) {
  extractTransactions.mockResolvedValueOnce(rows)
  const id = await ingestImage(image)
  await classifyCapture(id)
  return id
}

function show(element: React.ReactNode) {
  render(<RouterProvider router={createMemoryRouter([{ path: '/', element }])} />)
}

const saved = async () => (await db.transactions.toArray()).map((t) => `${t.payee}:${t.accountId}`).sort()

describe('account for movement lists', () => {
  it('asks before saving, then saves every row on the chosen account', async () => {
    const id = await read(row('Shell', 4_000), row('Starbucks', 1_000), row('Unclear', 700, { confidence: 0.5 }))
    expect(await saved()).toEqual([])

    show(<CaptureOutcome id={id} />)
    await screen.findByText('Which account are these 3 from?')
    await screen.findByRole('option', { name: 'Visa' })
    await userEvent.selectOptions(screen.getByLabelText('Account'), 'visa')
    await userEvent.click(screen.getByRole('button', { name: 'Save all 3' }))

    await screen.findByText('Saved 2')
    expect(await saved()).toEqual(['Shell:visa', 'Starbucks:visa'])
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Choose an account' })).not.toBeInTheDocument())
    // The unclear one still goes to review, with the account filled in.
    const unclear = (await db.captures.toArray()).find((c) => c.text === 'Unclear')
    expect(unclear).toMatchObject({ status: 'suggested', reviewReason: 'Low confidence', suggestion: { accountId: 'visa' } })
  })

  it('only asks about rows that name no account', async () => {
    await read(row('Shell', 4_000, { accountId: 'visa' }), row('Starbucks', 1_000), row('Uber', 900))
    expect(await saved()).toEqual(['Shell:visa'])
    expect((await db.captures.toArray()).filter((c) => c.needsAccount).map((c) => c.text).sort()).toEqual(['Starbucks', 'Uber'])
  })

  it('does not ask for a single movement or for text', async () => {
    await setSetting('captureAccountId', 'bank')
    await read(row('Receipt', 8_640))
    extractTransactions.mockResolvedValueOnce([row('Lunch', 2_500), row('Taxi', 1_000)])
    await classifyCapture(await ingest({ origin: 'voice', text: '25 on lunch and 10 on a taxi' }))
    expect(await saved()).toEqual(['Lunch:bank', 'Receipt:bank', 'Taxi:bank'])
  })

  it('saves once when answered twice', async () => {
    await read(row('Shell', 4_000), row('Starbucks', 1_000))
    const ids = (await db.captures.toArray()).map((c) => c.id)
    await Promise.all([assignAccount(ids, 'visa'), assignAccount(ids, 'bank')])
    expect(await saved()).toEqual(['Shell:visa', 'Starbucks:visa'])
  })

  it('keeps the rows in review when automatic saving is off', async () => {
    await setSetting('autoSaveCaptures', false)
    await read(row('Shell', 4_000), row('Starbucks', 1_000))
    await assignAccount((await db.captures.toArray()).map((c) => c.id), 'visa')
    expect(await saved()).toEqual([])
    expect((await db.captures.toArray()).every((c) => c.status === 'suggested' && !c.needsAccount && c.suggestion?.accountId === 'visa')).toBe(true)
  })

  it('asks in the inbox with the default account preselected, and allows reviewing one by one', async () => {
    await setSetting('captureAccountId', 'bank')
    await read(row('Shell', 4_000), row('Starbucks', 1_000))
    show(<CapturePage />)
    await screen.findByText('Which account are these 2 from?')
    await waitFor(() => expect(screen.getByLabelText('Account')).toHaveValue('bank'))
    await userEvent.click(screen.getByRole('button', { name: 'Review one by one' }))
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Dismiss' })).toHaveLength(2))
    expect(await saved()).toEqual([])
  })
})
