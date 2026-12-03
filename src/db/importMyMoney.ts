import type { ImportPlan } from '@/domain/myMoneyCsv'
import { db } from './db'

/** Add a My Money import plan in one transaction: all of it or nothing. */
export async function applyMyMoneyImport(plan: ImportPlan, now = Date.now()): Promise<void> {
  await db.transaction('rw', [db.accounts, db.categories, db.transactions], async () => {
    // createdAt follows the plan's order so new accounts and categories list in a stable order.
    await db.accounts.bulkAdd(plan.accounts.map((a, i) => ({ ...a, createdAt: now + i })))
    await db.categories.bulkAdd(plan.categories.map((c, i) => ({ ...c, createdAt: now + i })))
    await db.transactions.bulkAdd(
      plan.transactions.map((t) => ({ ...t, id: crypto.randomUUID(), source: 'manual' as const, createdAt: now, updatedAt: now })),
    )
  })
}
