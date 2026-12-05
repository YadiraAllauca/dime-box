import type { Account, Category } from './types'
import { defaultAccountMapping, guessAccountKind, parseCsv, parseTransactionsCsv, parseCsvDate, planCsvImport } from './csvImport'

const CSV = [
  '"TIME","TYPE","AMOUNT","CATEGORY","ACCOUNT","NOTES" ',
  '"Jan 05, 2025 9:15 AM","(*) Transfer","150.00","  -  ","MAIN-BANK->BANK SAVINGS","" ',
  '"Jan 06, 2025 7:40 PM","(-) Expense","7.50","Food","MY-CASH","lunch, ""menu""" ',
  '"Jan 06, 2025 8:05 PM","(+) Income","3.25","Found","MY-CASH","" ',
  '"Mar 14, 2026 12:05 AM","(-) Expense","1,250.50","None","MAIN-BANK","" ',
  '"garbage","(-) Expense","x","Food","MY-CASH","" ',
].join('\r\n')

const cat = (id: string, name: string, kind: Category['kind'], archived = false): Category => ({ id, name, kind, icon: 'x', archived, createdAt: 0 })
const categories = [cat('food', 'Food & Dining', 'expense'), cat('oe', 'Other Expense', 'expense'), cat('oi', 'Other Income', 'income')]
const cash: Account = { id: 'cash', name: 'Cash', kind: 'cash', currency: 'USD', initialBalance: 0, archived: false, createdAt: 0 }

function ids() {
  let n = 0
  return () => `new${++n}`
}

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, commas and trailing spaces', () => {
    expect(parseCsv('"a","b, c" \r\n"d ""e""",f\n')).toEqual([['a', 'b, c'], ['d "e"', 'f']])
  })
})

describe('parseCsvDate', () => {
  it('reads 12-hour local times', () => {
    const d = new Date(parseCsvDate('Mar 14, 2026 12:05 AM'))
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 2, 14, 0, 5])
    expect(new Date(parseCsvDate('Jan 06, 2025 7:40 PM')).getHours()).toBe(19)
    expect(parseCsvDate('yesterday')).toBeNaN()
  })
})

describe('parseTransactionsCsv', () => {
  it('reads expenses, income and transfers and reports bad lines', () => {
    const { rows, invalidLines } = parseTransactionsCsv(CSV)
    expect(invalidLines).toEqual([6])
    expect(rows.map((r) => r.type)).toEqual(['transfer', 'expense', 'income', 'expense'])
    expect(rows[0]).toMatchObject({ account: 'MAIN-BANK', toAccount: 'BANK SAVINGS', amount: 15_000 })
    expect(rows[1]).toMatchObject({ category: 'Food', amount: 750, note: 'lunch, "menu"' })
    expect(rows[3]!.amount).toBe(125_050)
  })

  it('rejects other files', () => {
    expect(() => parseTransactionsCsv('a,b\n1,2')).toThrow('not supported')
  })
})

describe('planCsvImport', () => {
  const { rows } = parseTransactionsCsv(CSV)

  it('maps accounts and categories, creating only what is missing', () => {
    const mapping = { ...defaultAccountMapping(['MAIN-BANK', 'BANK SAVINGS', 'MY-CASH'], [cash]), 'MY-CASH': 'cash' }
    const plan = planCsvImport(rows, { accounts: [cash], categories, accountMapping: mapping, currency: 'USD', existing: [], newId: ids() })
    expect(plan.accounts.map((a) => [a.name, a.kind])).toEqual([['MAIN-BANK', 'bank'], ['BANK SAVINGS', 'savings']])
    expect(plan.categories.map((c) => [c.name, c.kind, c.icon])).toEqual([['Found', 'income', 'piggy-bank']])
    const [transfer, food, found, none] = plan.transactions
    expect(transfer).toMatchObject({ type: 'transfer', accountId: 'new1', toAccountId: 'new2' })
    expect(food).toMatchObject({ accountId: 'cash', categoryId: 'food', note: 'lunch, "menu"' })
    expect(found!.categoryId).toBe('new3')
    expect(none!.categoryId).toBe('oe')
  })

  it('skips rows already imported but keeps identical rows within the file', () => {
    const twice = [rows[1]!, rows[1]!]
    const ctx = { accounts: [cash], categories, accountMapping: { 'MY-CASH': 'cash' }, currency: 'USD' }
    expect(planCsvImport(twice, { ...ctx, existing: [] }).transactions).toHaveLength(2)
    const once = { type: 'expense' as const, amount: 750, accountId: 'cash', date: rows[1]!.date }
    const plan = planCsvImport(twice, { ...ctx, existing: [once] })
    expect([plan.transactions.length, plan.skipped]).toEqual([1, 1])
  })

  it('skips transfers whose two accounts were mapped to the same one', () => {
    const plan = planCsvImport([rows[0]!], { accounts: [cash], categories, accountMapping: { 'MAIN-BANK': 'cash', 'BANK SAVINGS': 'cash' }, currency: 'USD', existing: [] })
    expect([plan.transactions.length, plan.skipped]).toEqual([0, 1])
  })
})

describe('planCsvImport target balances', () => {
  const { rows } = parseTransactionsCsv(CSV)

  it('sets starting balances so accounts end at the given balance', () => {
    const existing = [{ type: 'income' as const, amount: 1_000, accountId: 'cash', date: 0 }]
    const plan = planCsvImport(rows, {
      accounts: [cash],
      categories,
      accountMapping: { 'MY-CASH': 'cash' },
      currency: 'USD',
      existing,
      targetBalances: { 'MAIN-BANK': 50_000, 'MY-CASH': 2_000 },
      newId: ids(),
    })
    // MAIN-BANK: −150.00 transfer −1,250.50 expense → starts at 500 + 1,400.50
    expect(plan.accounts.find((a) => a.name === 'MAIN-BANK')!.initialBalance).toBe(190_050)
    expect(plan.accounts.find((a) => a.name === 'BANK SAVINGS')!.initialBalance).toBe(0)
    // Cash: +10.00 existing −7.50 +3.25 = 5.75 → starts at 20.00 − 5.75
    expect(plan.initialBalances).toEqual([{ accountId: 'cash', initialBalance: 1_425 }])
  })
})

describe('guessAccountKind', () => {
  it('guesses from the name', () => {
    expect(['MY-CASH', 'COOP SAVINGS', 'LOANS', 'MAIN-BANK'].map(guessAccountKind)).toEqual(['cash', 'savings', 'other', 'bank'])
  })
})

describe('defaultAccountMapping', () => {
  it('matches names, then sends the most used cash-like account to the existing cash account', () => {
    const visa: Account = { ...cash, id: 'v', name: 'main-bank', kind: 'bank' }
    expect(defaultAccountMapping(['MAIN-BANK', 'MY-CASH', 'POCKET CASH', 'LOANS'], [cash, visa])).toEqual({ 'MAIN-BANK': 'v', 'MY-CASH': 'cash', 'POCKET CASH': '', LOANS: '' })
  })
})
