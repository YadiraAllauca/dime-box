import { createBackup, parseBackup, restoreBackup } from './backup'
import { DimeBoxDB } from './db'

let source: DimeBoxDB
let target: DimeBoxDB

beforeEach(async () => {
  source = new DimeBoxDB(`src-${crypto.randomUUID()}`)
  target = new DimeBoxDB(`dst-${crypto.randomUUID()}`)
  await Promise.all([source.open(), target.open()])
})

afterEach(async () => {
  await Promise.all([source.delete(), target.delete()])
})

describe('backup round-trip', () => {
  it('seeds default categories and a cash account on first open', async () => {
    expect(await source.categories.count()).toBeGreaterThan(20)
    expect(await source.accounts.count()).toBe(1)
  })

  it('restores exactly what was exported and keeps secrets out', async () => {
    const account = (await source.accounts.toArray())[0]!
    const category = (await source.categories.where('kind').equals('expense').first())!
    await source.transactions.add({
      id: 't1',
      type: 'expense',
      amount: 1234,
      accountId: account.id,
      categoryId: category.id,
      date: Date.now(),
      source: 'manual',
      createdAt: 0,
      updatedAt: 0,
    })
    await source.settings.bulkPut([
      { key: 'anthropicApiKey', value: 'sk-secret' },
      { key: 'emailScriptUrl', value: 'https://script.google.com/macros/s/source/exec' },
      { key: 'emailScriptKey', value: 'email-secret' },
      { key: 'baseCurrency', value: 'PEN' },
    ])
    await target.settings.put({ key: 'anthropicApiKey', value: 'sk-device' })
    await target.settings.bulkPut([
      { key: 'emailScriptKey', value: 'email-device' },
      { key: 'emailSyncedAt', value: 5 },
    ])

    const json = JSON.stringify(await createBackup(source))
    expect(json).not.toContain('sk-secret')
    expect(json).not.toContain('email-secret')
    expect(json).not.toContain('script.google.com')

    await restoreBackup(parseBackup(json), target)

    expect(await target.transactions.get('t1')).toMatchObject({ amount: 1234 })
    expect(await target.categories.count()).toBe(await source.categories.count())
    expect(await target.accounts.count()).toBe(1)
    expect((await target.settings.get('baseCurrency'))?.value).toBe('PEN')
    expect((await target.settings.get('anthropicApiKey'))?.value).toBe('sk-device')
    expect((await target.settings.get('emailScriptKey'))?.value).toBe('email-device')
    expect((await target.settings.get('emailSyncedAt'))?.value).toBe(5)
  })

  it('carries recurring schedules, and accepts backups made before they existed', async () => {
    const account = (await source.accounts.toArray())[0]!
    await source.recurring.add({ id: 'r1', type: 'expense', amount: 80_000, accountId: account.id, categoryId: 'c', frequency: 'monthly', startDate: 1, endDate: 2, generated: 3, createdAt: 0 })
    await target.recurring.add({ id: 'stale', type: 'expense', amount: 1, accountId: 'x', categoryId: 'c', frequency: 'daily', startDate: 1, generated: 0, createdAt: 0 })

    const backup = await createBackup(source)
    await restoreBackup(parseBackup(JSON.stringify(backup)), target)
    expect(await target.recurring.toArray()).toEqual([expect.objectContaining({ id: 'r1', frequency: 'monthly', endDate: 2, generated: 3 })])

    const { recurring: _dropped, ...oldData } = backup.data
    expect(parseBackup(JSON.stringify({ ...backup, data: oldData })).data.recurring).toEqual([])
  })

  it('carries loans, and accepts backups made before they existed', async () => {
    const account = (await source.accounts.toArray())[0]!
    await source.accounts.add({ id: 'lent', name: 'Lent', kind: 'loan', currency: 'USD', initialBalance: 0, archived: false, createdAt: 0 })
    await source.loans.add({ id: 'l1', person: 'Juan', principal: 50_000, accountId: account.id, lentDate: 1, rateBps: 500, ratePer: 'month', createdAt: 0 })
    await source.transactions.add({ id: 'lend', type: 'transfer', amount: 50_000, accountId: account.id, toAccountId: 'lent', date: 1, source: 'manual', loanId: 'l1', createdAt: 0, updatedAt: 0 })

    const backup = await createBackup(source)
    await restoreBackup(parseBackup(JSON.stringify(backup)), target)
    expect(await target.loans.toArray()).toEqual([expect.objectContaining({ id: 'l1', person: 'Juan', rateBps: 500 })])
    expect(await target.transactions.get('lend')).toMatchObject({ loanId: 'l1' })
    expect((await target.accounts.get('lent'))?.kind).toBe('loan')

    const { loans: _dropped, ...oldData } = backup.data
    expect(parseBackup(JSON.stringify({ ...backup, data: oldData })).data.loans).toEqual([])
  })

  it('carries temporary budgets and expense links, and accepts backups made before they existed', async () => {
    const account = (await source.accounts.toArray())[0]!
    await source.tempBudgets.add({ id: 'trip', name: 'Trip', limit: 30_000, startDate: 1, endDate: 9, createdAt: 0 })
    await source.transactions.add({ id: 'e', type: 'expense', amount: 4_000, accountId: account.id, categoryId: 'c', date: 5, source: 'manual', tempBudgetId: 'trip', createdAt: 0, updatedAt: 0 })

    const backup = await createBackup(source)
    await restoreBackup(parseBackup(JSON.stringify(backup)), target)
    expect(await target.tempBudgets.toArray()).toEqual([expect.objectContaining({ id: 'trip', name: 'Trip', limit: 30_000 })])
    expect(await target.transactions.get('e')).toMatchObject({ tempBudgetId: 'trip' })

    const { tempBudgets: _dropped, ...oldData } = backup.data
    expect(parseBackup(JSON.stringify({ ...backup, data: oldData })).data.tempBudgets).toEqual([])
    const reversed = { ...backup.data, tempBudgets: [{ id: 'x', name: 'X', limit: 1, startDate: 9, endDate: 1, createdAt: 0 }] }
    expect(() => parseBackup(JSON.stringify({ ...backup, data: reversed }))).toThrow('valid Dime Box backup')
  })

  it('carries debts and goals, and accepts backups made before they existed', async () => {
    const account = (await source.accounts.toArray())[0]!
    await source.debts.add({ id: 'bank', lender: 'Bank', balance: 1_200_000, startDate: 1, installment: 45_000, paymentDay: 5, rateBps: 1200, createdAt: 0 })
    await source.transactions.add({ id: 'pay', type: 'expense', amount: 45_000, accountId: account.id, categoryId: 'c', date: 5, source: 'manual', debtId: 'bank', createdAt: 0, updatedAt: 0 })
    await source.recurring.add({ id: 'auto', type: 'expense', amount: 45_000, accountId: account.id, categoryId: 'c', frequency: 'monthly', startDate: 5, generated: 1, debtId: 'bank', createdAt: 0 })
    await source.goals.add({ id: 'trip', name: 'Trip', target: 300_000, accountId: account.id, createdAt: 0 })

    const backup = await createBackup(source)
    await restoreBackup(parseBackup(JSON.stringify(backup)), target)
    expect(await target.debts.get('bank')).toMatchObject({ lender: 'Bank', rateBps: 1200 })
    expect(await target.transactions.get('pay')).toMatchObject({ debtId: 'bank' })
    expect(await target.recurring.get('auto')).toMatchObject({ debtId: 'bank' })
    expect(await target.goals.get('trip')).toMatchObject({ name: 'Trip', target: 300_000 })

    const { debts: _d, goals: _g, ...oldData } = backup.data
    const old = parseBackup(JSON.stringify({ ...backup, data: oldData })).data
    expect([old.debts, old.goals]).toEqual([[], []])
  })

  it('carries card settings, drops a paying account it does not have, and accepts older backups', async () => {
    const bank = (await source.accounts.toArray())[0]!
    const base = { kind: 'card' as const, currency: 'USD', initialBalance: 0, archived: false, createdAt: 0 }
    await source.accounts.bulkAdd([
      { ...base, id: 'visa', name: 'Visa', card: { closingDay: 15, dueDay: 5, payFromAccountId: bank.id, creditLimit: 200_000 } },
      { ...base, id: 'amex', name: 'Amex', card: { closingDay: 31, dueDay: 20, payFromAccountId: 'gone' } },
    ])
    const backup = await createBackup(source)
    await restoreBackup(parseBackup(JSON.stringify(backup)), target)
    expect((await target.accounts.get('visa'))?.card).toEqual({ closingDay: 15, dueDay: 5, payFromAccountId: bank.id, creditLimit: 200_000 })
    expect((await target.accounts.get('amex'))?.card).toEqual({ closingDay: 31, dueDay: 20 })

    const old = { ...backup, data: { ...backup.data, accounts: backup.data.accounts.map(({ card: _c, ...a }) => a) } }
    expect(parseBackup(JSON.stringify(old)).data.accounts.every((a) => a.card === undefined)).toBe(true)
    const bad = { ...backup, data: { ...backup.data, accounts: [{ ...base, id: 'x', name: 'X', card: { closingDay: 40 } }] } }
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('valid Dime Box backup')
  })

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('{"hello":1}')).toThrow(/not a valid Dime Box backup/)
    expect(() => parseBackup('nope')).toThrow(/not valid JSON/)
  })
})
