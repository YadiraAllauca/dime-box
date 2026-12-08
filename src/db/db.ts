import { Dexie, type EntityTable } from 'dexie'
import type { Account, Budget, CaptureItem, Category, Debt, EmailBox, EmailSeen, Goal, Loan, Recurring, SettingRow, TempBudget, Transaction } from '@/domain/types'
import { defaultCategories } from './seed'

export class DimeBoxDB extends Dexie {
  accounts!: EntityTable<Account, 'id'>
  categories!: EntityTable<Category, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  budgets!: EntityTable<Budget, 'id'>
  captures!: EntityTable<CaptureItem, 'id'>
  settings!: EntityTable<SettingRow, 'key'>
  recurring!: EntityTable<Recurring, 'id'>
  loans!: EntityTable<Loan, 'id'>
  tempBudgets!: EntityTable<TempBudget, 'id'>
  debts!: EntityTable<Debt, 'id'>
  goals!: EntityTable<Goal, 'id'>
  emailSeen!: EntityTable<EmailSeen, 'id'>
  emailBoxes!: EntityTable<EmailBox, 'id'>

  constructor(name = 'dime-box') {
    super(name)
    // Only indexed fields are listed. Bump the version and add an upgrade()
    // whenever the shape changes; never edit a released version in place.
    this.version(1).stores({
      accounts: 'id, archived',
      categories: 'id, kind, parentId, archived',
      transactions: 'id, date, type, accountId, toAccountId, categoryId, [type+date]',
      budgets: 'id, &categoryId',
      captures: 'id, status, receivedAt',
      settings: 'key',
    })
    // v2: recurring schedules. A new table only; existing rows need no change.
    this.version(2)
      .stores({ recurring: 'id' })
      .upgrade(() => {})
    // v3: loans, and an index to find a loan's transactions. Existing rows need no change.
    this.version(3)
      .stores({
        loans: 'id',
        transactions: 'id, date, type, accountId, toAccountId, categoryId, [type+date], loanId',
      })
      .upgrade(() => {})
    // v4: temporary budgets, and an index to find the expenses linked to one. Existing rows need no change.
    this.version(4)
      .stores({
        tempBudgets: 'id',
        transactions: 'id, date, type, accountId, toAccountId, categoryId, [type+date], loanId, tempBudgetId',
      })
      .upgrade(() => {})
    // v5: debts, and an index to find a debt's payments. Existing rows need no change.
    this.version(5)
      .stores({
        debts: 'id',
        transactions: 'id, date, type, accountId, toAccountId, categoryId, [type+date], loanId, tempBudgetId, debtId',
      })
      .upgrade(() => {})
    // v6: savings goals. A new table only.
    this.version(6)
      .stores({ goals: 'id' })
      .upgrade(() => {})
    // v7: ids of imported bank e-mails. A new table only.
    this.version(7)
      .stores({ emailSeen: 'id, seenAt' })
      .upgrade(() => {})
    // v8: several mailboxes. The single connection kept in settings becomes the first one.
    this.version(8)
      .stores({ emailBoxes: 'id' })
      .upgrade(async (tx) => {
        const settings = tx.table<SettingRow, string>('settings')
        const keys = ['emailScriptUrl', 'emailScriptKey', 'emailConnectedAt', 'emailSyncedAt', 'emailSyncError']
        const [url, key, connectedAt, syncedAt] = (await settings.bulkGet(keys)).map((r) => r?.value)
        await settings.bulkDelete(keys)
        if (typeof url !== 'string' || !url || typeof key !== 'string' || !key) return
        const since = typeof connectedAt === 'number' && connectedAt > 0 ? connectedAt : Date.now()
        const box: EmailBox = {
          id: crypto.randomUUID(),
          name: 'Deuna',
          senders: ['notificaciones@deunaapp.com'],
          url,
          key,
          connectedAt: since,
          syncedAt: typeof syncedAt === 'number' && syncedAt > since ? syncedAt : since,
          createdAt: Date.now(),
        }
        await tx.table('emailBoxes').add(box)
        // Message ids are now kept per mailbox.
        const seen = await tx.table<EmailSeen, string>('emailSeen').toArray()
        await tx.table('emailSeen').clear()
        await tx.table('emailSeen').bulkAdd(seen.map((m) => ({ ...m, id: `${box.id}:${m.id}` })))
      })

    this.on('populate', (tx) => {
      const now = Date.now()
      void tx.table('categories').bulkAdd(defaultCategories(now))
      void tx.table('accounts').add({
        id: crypto.randomUUID(),
        name: 'Cash',
        kind: 'cash',
        currency: 'USD',
        initialBalance: 0,
        archived: false,
        createdAt: now,
      } satisfies Account)
    })
  }
}

export const db = new DimeBoxDB()
