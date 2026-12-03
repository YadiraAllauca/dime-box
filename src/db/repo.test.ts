import type { Transaction } from '@/domain/types'
import { db } from './db'
import { deleteAccount, saveAccount } from './repo'
import { getSettings, setSetting } from './settings'

const tx = (p: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'accountId'>): Transaction => ({
  amount: 1_000,
  date: 0,
  source: 'manual',
  createdAt: 0,
  updatedAt: 0,
  ...p,
})

async function setup() {
  await db.delete()
  await db.open()
  await db.accounts.clear()
  const base = { kind: 'bank' as const, currency: 'USD', initialBalance: 0, archived: false }
  const old = await saveAccount({ ...base, name: 'Old Visa' })
  const visa = await saveAccount({ ...base, name: 'Visa' })
  const cash = await saveAccount({ ...base, name: 'Cash' })
  await db.transactions.bulkAdd([
    tx({ id: 'e1', type: 'expense', accountId: old }),
    tx({ id: 'i1', type: 'income', accountId: old }),
    tx({ id: 't-old-visa', type: 'transfer', accountId: old, toAccountId: visa }),
    tx({ id: 't-cash-old', type: 'transfer', accountId: cash, toAccountId: old }),
    tx({ id: 'other', type: 'expense', accountId: cash }),
  ])
  return { old, visa, cash }
}

describe('deleteAccount', () => {
  it('moves history to another account and drops self-transfers', async () => {
    const { old, visa, cash } = await setup()
    await setSetting('captureAccountId', old)
    await deleteAccount(old, { kind: 'move', toAccountId: visa })

    expect(await db.accounts.get(old)).toBeUndefined()
    const txs = await db.transactions.toArray()
    expect(txs.map((t) => t.id).sort()).toEqual(['e1', 'i1', 'other', 't-cash-old'])
    expect(txs.find((t) => t.id === 'e1')?.accountId).toBe(visa)
    expect(txs.find((t) => t.id === 't-cash-old')).toMatchObject({ accountId: cash, toAccountId: visa })
    expect((await getSettings()).captureAccountId).toBe('')
  })

  it('deletes every transaction to or from the account', async () => {
    const { old } = await setup()
    await deleteAccount(old, { kind: 'delete' })
    expect((await db.transactions.toArray()).map((t) => t.id)).toEqual(['other'])
  })

  it('refuses to delete the last account or move into itself', async () => {
    const { old, visa, cash } = await setup()
    await expect(deleteAccount(old, { kind: 'move', toAccountId: old })).rejects.toThrow('Pick another account')
    await deleteAccount(old, { kind: 'delete' })
    await deleteAccount(visa, { kind: 'delete' })
    await expect(deleteAccount(cash, { kind: 'delete' })).rejects.toThrow('Keep at least one account')
    expect(await db.accounts.count()).toBe(1)
  })
})
