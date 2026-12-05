import { defaultAccountMapping, csvAccountNames, parseTransactionsCsv, planCsvImport } from '@/domain/csvImport'
import { db } from './db'
import { applyCsvImport } from './importCsv'

const CSV = `"TIME","TYPE","AMOUNT","CATEGORY","ACCOUNT","NOTES"
"Jan 05, 2025 9:15 AM","(*) Transfer","150.00","  -  ","MAIN-BANK->MY-CASH",""
"Jan 06, 2025 7:40 PM","(-) Expense","7.50","Food","MY-CASH",""
"Jan 06, 2025 8:05 PM","(+) Income","3.25","Found","MY-CASH",""`

async function plan() {
  const [accounts, categories, existing] = await Promise.all([db.accounts.toArray(), db.categories.toArray(), db.transactions.toArray()])
  const { rows } = parseTransactionsCsv(CSV)
  const accountMapping = defaultAccountMapping(csvAccountNames(rows), accounts)
  return planCsvImport(rows, { accounts, categories, accountMapping, currency: 'USD', existing })
}

describe('applyCsvImport', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('adds the history onto the seeded Cash account and is safe to run twice', async () => {
    const cash = (await db.accounts.toArray())[0]!
    await applyCsvImport(await plan())
    expect((await db.accounts.toArray()).map((a) => a.name).sort()).toEqual(['Cash', 'MAIN-BANK'])
    const txs = await db.transactions.toArray()
    expect(txs).toHaveLength(3)
    expect(txs.filter((t) => t.accountId === cash.id || t.toAccountId === cash.id)).toHaveLength(3)
    expect((await db.categories.filter((c) => c.name === 'Found').count())).toBe(1)

    expect((await db.accounts.get(cash.id))!.initialBalance).toBe(0)
    const again = await plan()
    expect([again.transactions.length, again.skipped, again.accounts.length, again.categories.length]).toEqual([0, 3, 0, 0])
  })

  it('updates the starting balance of an existing account', async () => {
    const cash = (await db.accounts.toArray())[0]!
    const p = await plan()
    await applyCsvImport({ ...p, initialBalances: [{ accountId: cash.id, initialBalance: 1_234 }] })
    expect((await db.accounts.get(cash.id))!.initialBalance).toBe(1_234)
  })
})
