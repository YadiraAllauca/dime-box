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
    expect(db.verno).toBe(3)
    expect(await db.accounts.get('a')).toMatchObject({ name: 'Cash', initialBalance: 500 })
    expect(await db.transactions.get('t')).toMatchObject({ amount: 100 })
    expect(await db.recurring.count()).toBe(0)
    await db.recurring.add({ id: 'r', type: 'expense', amount: 100, accountId: 'a', categoryId: 'c', frequency: 'monthly', startDate: 1, generated: 0, createdAt: 1 })
    expect(await db.recurring.count()).toBe(1)
    expect(await db.loans.count()).toBe(0)
    await db.transactions.add({ id: 't2', type: 'transfer', amount: 100, accountId: 'a', toAccountId: 'b', date: 2, source: 'manual', loanId: 'l1', createdAt: 2, updatedAt: 2 })
    expect((await db.transactions.where('loanId').equals('l1').toArray()).map((t) => t.id)).toEqual(['t2'])
    await db.delete()
  })
})
