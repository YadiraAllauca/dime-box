import { Dexie, type EntityTable } from 'dexie'
import type { Account, Budget, CaptureItem, Category, SettingRow, Transaction } from '@/domain/types'
import { defaultCategories } from './seed'

export class DimeBoxDB extends Dexie {
  accounts!: EntityTable<Account, 'id'>
  categories!: EntityTable<Category, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  budgets!: EntityTable<Budget, 'id'>
  captures!: EntityTable<CaptureItem, 'id'>
  settings!: EntityTable<SettingRow, 'key'>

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
