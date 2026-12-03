import type { Account, Category } from './types'
import { defaultAccountMapping, guessAccountKind, parseCsv, parseMyMoneyCsv, parseMyMoneyDate, planMyMoneyImport } from './myMoneyCsv'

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

describe('parseMyMoneyDate', () => {
  it('reads 12-hour local times', () => {
    const d = new Date(parseMyMoneyDate('Mar 14, 2026 12:05 AM'))
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 2, 14, 0, 5])
    expect(new Date(parseMyMoneyDate('Jan 06, 2025 7:40 PM')).getHours()).toBe(19)
    expect(parseMyMoneyDate('yesterday')).toBeNaN()
  })
})

describe('parseMyMoneyCsv', () => {
  it('reads expenses, income and transfers and reports bad lines', () => {
    const { rows, invalidLines } = parseMyMoneyCsv(CSV)
    expect(invalidLines).toEqual([6])
    expect(rows.map((r) => r.type)).toEqual(['transfer', 'expense', 'income', 'expense'])
    expect(rows[0]).toMatchObject({ account: 'MAIN-BANK', toAccount: 'BANK SAVINGS', amount: 15_000 })
    expect(rows[1]).toMatchObject({ category: 'Food', amount: 750, note: 'lunch, "menu"' })
    expect(rows[3]!.amount).toBe(125_050)
  })

  it('rejects other files', () => {
    expect(() => parseMyMoneyCsv('a,b\n1,2')).toThrow('not a My Money export')
  })
})

describe('planMyMoneyImport', () => {
  const { rows } = parseMyMoneyCsv(CSV)

  it('maps accounts and categories, creating only what is missing', () => {
    const mapping = { ...defaultAccountMapping(['MAIN-BANK', 'BANK SAVINGS', 'MY-CASH'], [cash]), 'MY-CASH': 'cash' }
    const plan = planMyMoneyImport(rows, { accounts: [cash], categories, accountMapping: mapping, currency: 'USD', existing: [], newId: ids() })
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
    expect(planMyMoneyImport(twice, { ...ctx, existing: [] }).transactions).toHaveLength(2)
    const once = { type: 'expense' as const, amount: 750, accountId: 'cash', date: rows[1]!.date }
    const plan = planMyMoneyImport(twice, { ...ctx, existing: [once] })
    expect([plan.transactions.length, plan.skipped]).toEqual([1, 1])
  })

  it('skips transfers whose two accounts were mapped to the same one', () => {
    const plan = planMyMoneyImport([rows[0]!], { accounts: [cash], categories, accountMapping: { 'MAIN-BANK': 'cash', 'BANK SAVINGS': 'cash' }, currency: 'USD', existing: [] })
    expect([plan.transactions.length, plan.skipped]).toEqual([0, 1])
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
