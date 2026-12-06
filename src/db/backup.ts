import { z } from 'zod'
import { db, type DimeBoxDB } from './db'
import { DEVICE_ONLY_SETTING_KEYS } from './settings'

export const BACKUP_FORMAT = 'dime-box-backup'
export const BACKUP_VERSION = 1

const minor = z.number().int()
const id = z.string().min(1)

const account = z.object({
  id,
  name: z.string(),
  kind: z.enum(['cash', 'bank', 'card', 'savings', 'wallet', 'other', 'loan']),
  currency: z.string().length(3),
  initialBalance: minor,
  mask: z.string().optional(),
  // Absent in backups made before card settings existed.
  card: z
    .object({
      closingDay: z.number().int().min(1).max(31).optional(),
      dueDay: z.number().int().min(1).max(31).optional(),
      payFromAccountId: z.string().optional(),
      creditLimit: minor.positive().optional(),
    })
    .optional(),
  archived: z.boolean(),
  createdAt: z.number(),
})

const category = z.object({
  id,
  name: z.string(),
  kind: z.enum(['income', 'expense']),
  icon: z.string(),
  color: z.string().optional(),
  parentId: z.string().optional(),
  archived: z.boolean(),
  createdAt: z.number(),
})

const transaction = z.object({
  id,
  type: z.enum(['income', 'expense', 'transfer']),
  amount: minor.nonnegative(),
  accountId: id,
  toAccountId: z.string().optional(),
  categoryId: z.string().optional(),
  date: z.number(),
  payee: z.string().optional(),
  note: z.string().optional(),
  source: z.enum(['manual', 'capture']),
  recurringId: z.string().optional(),
  loanId: z.string().optional(),
  tempBudgetId: z.string().optional(),
  debtId: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
})

const budget = z.object({
  id,
  categoryId: id,
  limit: minor.nonnegative(),
  period: z.enum(['monthly', 'yearly']),
  createdAt: z.number(),
})

const tempBudget = z
  .object({
    id,
    name: z.string().min(1),
    limit: minor.positive(),
    startDate: z.number(),
    endDate: z.number(),
    createdAt: z.number(),
  })
  .refine((b) => b.endDate >= b.startDate, 'A temporary budget must end on or after its start')

const schedule = z.object({
  id,
  type: z.enum(['income', 'expense', 'transfer']),
  amount: minor.positive(),
  accountId: id,
  toAccountId: z.string().optional(),
  categoryId: z.string().optional(),
  payee: z.string().optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  startDate: z.number(),
  endDate: z.number().optional(),
  generated: z.number().int().nonnegative(),
  debtId: z.string().optional(),
  createdAt: z.number(),
})

const debt = z.object({
  id,
  lender: z.string().min(1),
  balance: minor.positive(),
  startDate: z.number(),
  installment: minor.positive().optional(),
  paymentDay: z.number().int().min(1).max(28).optional(),
  rateBps: z.number().int().nonnegative().optional(),
  note: z.string().optional(),
  paidOffAt: z.number().optional(),
  createdAt: z.number(),
})

const goal = z.object({
  id,
  name: z.string().min(1),
  target: minor.positive(),
  targetDate: z.number().optional(),
  accountId: z.string().optional(),
  createdAt: z.number(),
})

const loan = z.object({
  id,
  person: z.string(),
  principal: minor.positive(),
  accountId: id,
  lentDate: z.number(),
  dueDate: z.number().optional(),
  expectedTotal: minor.positive().optional(),
  rateBps: z.number().int().nonnegative().optional(),
  ratePer: z.enum(['month', 'year']).optional(),
  note: z.string().optional(),
  closedAt: z.number().optional(),
  createdAt: z.number(),
})

const setting = z.object({ key: z.string(), value: z.unknown() })

export const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.number(),
  data: z.object({
    accounts: z.array(account),
    categories: z.array(category),
    transactions: z.array(transaction),
    budgets: z.array(budget),
    // Absent in backups made before schedules existed.
    recurring: z.array(schedule).default([]),
    loans: z.array(loan).default([]),
    tempBudgets: z.array(tempBudget).default([]),
    debts: z.array(debt).default([]),
    goals: z.array(goal).default([]),
    settings: z.array(setting),
  }),
})

export type Backup = z.infer<typeof backupSchema>

/** Snapshot of everything except device-only settings (API key, alert state) and the capture inbox. */
export async function createBackup(database: DimeBoxDB = db): Promise<Backup> {
  const [accounts, categories, transactions, budgets, recurring, loans, tempBudgets, debts, goals, settings] = await Promise.all([
    database.accounts.toArray(),
    database.categories.toArray(),
    database.transactions.toArray(),
    database.budgets.toArray(),
    database.recurring.toArray(),
    database.loans.toArray(),
    database.tempBudgets.toArray(),
    database.debts.toArray(),
    database.goals.toArray(),
    database.settings.toArray(),
  ])
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    data: {
      accounts,
      categories,
      transactions,
      budgets,
      recurring,
      loans,
      tempBudgets,
      debts,
      goals,
      settings: settings.filter((s) => !DEVICE_ONLY_SETTING_KEYS.has(s.key)),
    },
  }
}

export function parseBackup(json: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new Error('The file is not valid JSON.')
  }
  const result = backupSchema.safeParse(raw)
  if (!result.success) {
    throw new Error(`This is not a valid Dime Box backup: ${z.prettifyError(result.error)}`)
  }
  return result.data
}

/**
 * Replace all ledger data with the backup in one transaction.
 * Secrets already stored on this device are kept.
 */
export async function restoreBackup(backup: Backup, database: DimeBoxDB = db): Promise<void> {
  const { data } = backup
  await database.transaction(
    'rw',
    [database.accounts, database.categories, database.transactions, database.budgets, database.recurring, database.loans, database.tempBudgets, database.debts, database.goals, database.settings],
    async () => {
      await Promise.all([
        database.accounts.clear(),
        database.categories.clear(),
        database.transactions.clear(),
        database.budgets.clear(),
        database.recurring.clear(),
        database.loans.clear(),
        database.tempBudgets.clear(),
        database.debts.clear(),
        database.goals.clear(),
      ])
      const settingKeys = (await database.settings.toCollection().primaryKeys()).filter(
        (k) => !DEVICE_ONLY_SETTING_KEYS.has(k),
      )
      await database.settings.bulkDelete(settingKeys)
      // A card can't be paid from an account the backup doesn't have.
      const accountIds = new Set(data.accounts.map((a) => a.id))
      await database.accounts.bulkAdd(
        data.accounts.map((a) => {
          if (!a.card?.payFromAccountId || accountIds.has(a.card.payFromAccountId)) return a
          const { payFromAccountId: _gone, ...card } = a.card
          return { ...a, card }
        }),
      )
      await database.categories.bulkAdd(data.categories)
      await database.transactions.bulkAdd(data.transactions)
      await database.budgets.bulkAdd(data.budgets)
      await database.recurring.bulkAdd(data.recurring)
      await database.loans.bulkAdd(data.loans)
      await database.tempBudgets.bulkAdd(data.tempBudgets)
      await database.debts.bulkAdd(data.debts)
      await database.goals.bulkAdd(data.goals)
      await database.settings.bulkPut(data.settings.filter((s) => !DEVICE_ONLY_SETTING_KEYS.has(s.key)))
    },
  )
}

export function backupFileName(date = new Date()): string {
  return `dime-box-backup-${date.toISOString().slice(0, 10)}.json`
}

/** Share the file (Android share sheet → Drive, e-mail, etc.) or fall back to a download. */
export async function exportBackupFile(): Promise<void> {
  const backup = await createBackup()
  const file = new File([JSON.stringify(backup, null, 2)], backupFileName(), { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Dime Box backup' })
      return
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}
