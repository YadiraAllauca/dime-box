import { Dexie } from 'dexie'
import { DimeBoxDB } from './db'

describe('migrations', () => {
  it('upgrades a version 1 database to the current version, keeping its data', async () => {
    const name = `migrate-${crypto.randomUUID()}`
    const v1 = new Dexie(name)
    v1.version(1).stores({
      accounts: 'id, archived',
      categories: 'id, kind, parentId, archived',
      transactions: 'id, date, type, accountId, toAccountId, categoryId, [type+date]',
      budgets: 'id, &categoryId',
      captures: 'id, status, receivedAt',
      settings: 'key',
    })
    await v1.table('accounts').add({ id: 'a', name: 'Cash', kind: 'cash', currency: 'USD', initialBalance: 500, archived: false, createdAt: 1 })
    await v1.table('transactions').add({ id: 't', type: 'expense', amount: 100, accountId: 'a', date: 1, source: 'manual', createdAt: 1, updatedAt: 1 })
    v1.close()

    const db = new DimeBoxDB(name)
    await db.open()
    expect(db.verno).toBe(8)
    expect(await db.accounts.get('a')).toMatchObject({ name: 'Cash', initialBalance: 500 })
    expect(await db.transactions.get('t')).toMatchObject({ amount: 100 })
    expect(await db.recurring.count()).toBe(0)
    await db.recurring.add({ id: 'r', type: 'expense', amount: 100, accountId: 'a', categoryId: 'c', frequency: 'monthly', startDate: 1, generated: 0, createdAt: 1 })
    expect(await db.recurring.count()).toBe(1)
    expect(await db.loans.count()).toBe(0)
    await db.transactions.add({ id: 't2', type: 'transfer', amount: 100, accountId: 'a', toAccountId: 'b', date: 2, source: 'manual', loanId: 'l1', createdAt: 2, updatedAt: 2 })
    expect((await db.transactions.where('loanId').equals('l1').toArray()).map((t) => t.id)).toEqual(['t2'])
    expect(await db.tempBudgets.count()).toBe(0)
    await db.tempBudgets.add({ id: 'tb', name: 'Trip', limit: 30_000, startDate: 1, endDate: 9, createdAt: 1 })
    await db.transactions.add({ id: 't3', type: 'expense', amount: 50, accountId: 'a', categoryId: 'c', date: 3, source: 'manual', tempBudgetId: 'tb', createdAt: 3, updatedAt: 3 })
    expect((await db.transactions.where('tempBudgetId').equals('tb').toArray()).map((t) => t.id)).toEqual(['t3'])
    expect(await db.debts.count()).toBe(0)
    await db.transactions.add({ id: 't4', type: 'expense', amount: 45_000, accountId: 'a', categoryId: 'c', date: 4, source: 'manual', debtId: 'd1', createdAt: 4, updatedAt: 4 })
    expect((await db.transactions.where('debtId').equals('d1').toArray()).map((t) => t.id)).toEqual(['t4'])
    expect(await db.goals.count()).toBe(0)
    await db.emailSeen.add({ id: 'm1', seenAt: 5 })
    expect(await db.emailSeen.where('seenAt').below(6).count()).toBe(1)
    await db.delete()
  })

  it('turns the single e-mail connection of version 7 into the first mailbox', async () => {
    const name = `migrate-${crypto.randomUUID()}`
    const v7 = new Dexie(name)
    v7.version(7).stores({ settings: 'key', emailSeen: 'id, seenAt' })
    await v7.table('settings').bulkAdd([
      { key: 'emailScriptUrl', value: 'https://script.google.com/macros/s/x/exec' },
      { key: 'emailScriptKey', value: 'secret' },
      { key: 'emailConnectedAt', value: 10 },
      { key: 'emailSyncedAt', value: 20 },
      { key: 'baseCurrency', value: 'USD' },
    ])
    await v7.table('emailSeen').add({ id: 'm1', seenAt: 15 })
    v7.close()

    const db = new DimeBoxDB(name)
    await db.open()
    const boxes = await db.emailBoxes.toArray()
    expect(boxes).toEqual([expect.objectContaining({ url: 'https://script.google.com/macros/s/x/exec', key: 'secret', connectedAt: 10, syncedAt: 20 })])
    expect(await db.emailSeen.toArray()).toEqual([{ id: `${boxes[0]!.id}:m1`, seenAt: 15 }])
    expect((await db.settings.toArray()).map((r) => r.key)).toEqual(['baseCurrency'])
    await db.delete()
  })
})
