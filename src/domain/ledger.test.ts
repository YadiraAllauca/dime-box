import { accountBalance, balanceAfter, balanceHistory, categoryHistory, balances, overdrawAfter, filterTransactions, budgetProgress, incomeUse, monthlySeries, monthPeriod, monthShares, pendingBudgetAlerts, spentByCategory, splitBalances, totals } from './ledger'
import type { Account, Budget, Transaction } from './types'

const acc = (id: string, initial = 0): Account => ({
  id,
  name: id,
  kind: 'bank',
  currency: 'USD',
  initialBalance: initial,
  archived: false,
  createdAt: 0,
})

let n = 0
const tx = (p: Partial<Transaction> & Pick<Transaction, 'type' | 'amount' | 'accountId'>): Transaction => ({
  id: String(n++),
  date: new Date(2026, 5, 10).getTime(),
  source: 'manual',
  createdAt: 0,
  updatedAt: 0,
  ...p,
})

const txs = [
  tx({ type: 'income', amount: 100_000, accountId: 'a', categoryId: 'salary' }),
  tx({ type: 'expense', amount: 2_500, accountId: 'a', categoryId: 'food' }),
  tx({ type: 'expense', amount: 1_500, accountId: 'b', categoryId: 'food' }),
  tx({ type: 'transfer', amount: 10_000, accountId: 'a', toAccountId: 'b' }),
  tx({ type: 'expense', amount: 9_999, accountId: 'a', categoryId: 'food', date: new Date(2026, 4, 1).getTime() }),
]

describe('filterTransactions', () => {
  const list = [
    tx({ type: 'expense', amount: 500, accountId: 'a', categoryId: 'food', payee: 'Blue Cafe' }),
    tx({ type: 'income', amount: 900, accountId: 'a', categoryId: 'salary', note: 'June pay' }),
    tx({ type: 'transfer', amount: 100, accountId: 'a', toAccountId: 'b' }),
  ]
  const name = (id: string) => ({ food: 'Food', salary: 'Salary' })[id]

  it('returns everything with no filter', () => {
    expect(filterTransactions(list, {})).toHaveLength(3)
    expect(filterTransactions(list, { type: 'all', query: '  ' })).toHaveLength(3)
  })

  it('filters by type', () => {
    expect(filterTransactions(list, { type: 'transfer' })).toEqual([list[2]])
  })

  it('searches payee, note and category name, ignoring case', () => {
    expect(filterTransactions(list, { query: 'cafe' }, name)).toEqual([list[0]])
    expect(filterTransactions(list, { query: 'JUNE' }, name)).toEqual([list[1]])
    expect(filterTransactions(list, { query: 'sala' }, name)).toEqual([list[1]])
    expect(filterTransactions(list, { query: 'sala', type: 'expense' }, name)).toEqual([])
  })
})

describe('splitBalances', () => {
  const kinded = (id: string, kind: Account['kind'], initial: number): Account => ({ ...acc(id, initial), kind })

  it('puts savings accounts apart from spendable money', () => {
    const accounts = [kinded('cash', 'cash', 20_000), kinded('bank', 'bank', 100_000), kinded('trip', 'savings', 50_000)]
    expect(splitBalances(accounts, balances(accounts, []))).toEqual({ available: 120_000, savings: 50_000, lent: 0, total: 170_000, hasSavings: true })
  })

  it('lets card debt lower available money', () => {
    const accounts = [kinded('bank', 'bank', 100_000), kinded('visa', 'card', -30_000)]
    expect(splitBalances(accounts, balances(accounts, []))).toMatchObject({ available: 70_000, savings: 0, hasSavings: false })
  })

  it('keeps lent money apart from available, inside the total', () => {
    const accounts = [kinded('bank', 'bank', 100_000), kinded('lent', 'loan', 0)]
    const lend = [tx({ type: 'transfer', amount: 50_000, accountId: 'bank', toAccountId: 'lent' })]
    expect(splitBalances(accounts, balances(accounts, lend))).toEqual({ available: 50_000, savings: 0, lent: 50_000, total: 100_000, hasSavings: false })
  })

  it('moves money between groups on a transfer to savings, keeping the total', () => {
    const accounts = [kinded('bank', 'bank', 100_000), kinded('trip', 'savings', 50_000)]
    const moved = [tx({ type: 'transfer', amount: 10_000, accountId: 'bank', toAccountId: 'trip' })]
    expect(splitBalances(accounts, balances(accounts, moved))).toEqual({ available: 90_000, savings: 60_000, lent: 0, total: 150_000, hasSavings: true })
  })
})

describe('balances', () => {
  it('applies income, expense and both sides of a transfer', () => {
    expect(accountBalance(acc('a', 5_000), txs)).toBe(5_000 + 100_000 - 2_500 - 10_000 - 9_999)
    expect(accountBalance(acc('b'), txs)).toBe(-1_500 + 10_000)
    const map = balances([acc('a', 5_000), acc('b')], txs)
    expect(map.get('a')).toBe(82_501)
    expect(map.get('b')).toBe(8_500)
  })
})

describe('totals', () => {
  it('excludes transfers and respects the period', () => {
    const june = monthPeriod(new Date(2026, 5, 15))
    expect(totals(txs, june)).toEqual({ income: 100_000, expense: 4_000, net: 96_000 })
  })
})

describe('spentByCategory', () => {
  it('groups expenses in the period', () => {
    const june = monthPeriod(new Date(2026, 5, 15))
    expect(spentByCategory(txs, june).get('food')).toBe(4_000)
  })
})

describe('budgetProgress', () => {
  it('flags warning at 80% and over above 100%', () => {
    const b = (limit: number): Budget => ({ id: 'x', categoryId: 'food', limit, period: 'monthly', createdAt: 0 })
    const now = new Date(2026, 5, 20)
    expect(budgetProgress(b(10_000), txs, now).status).toBe('ok')
    expect(budgetProgress(b(5_000), txs, now).status).toBe('warning')
    expect(budgetProgress(b(3_000), txs, now)).toMatchObject({ status: 'over', spent: 4_000, remaining: -1_000 })
  })
})

describe('monthlySeries', () => {
  it('returns 12 buckets with per-month totals', () => {
    const s = monthlySeries(txs, new Date(2026, 0, 1))
    expect(s).toHaveLength(12)
    expect(s[4]).toMatchObject({ label: 'May', expense: 9_999 })
    expect(s[5]).toMatchObject({ label: 'Jun', income: 100_000, expense: 4_000 })
  })
})

describe('pendingBudgetAlerts', () => {
  const now = new Date(2026, 5, 20)
  const b = (limit: number): Budget => ({ id: 'food-b', categoryId: 'food', limit, period: 'monthly', createdAt: 0 })

  it('alerts once per level and period', () => {
    const p = [budgetProgress(b(5_000), txs, now)] // 80% → warning
    const first = pendingBudgetAlerts(p, new Set(), now)
    expect(first.alerts.map((a) => a.level)).toEqual(['warning'])
    expect(first.keys).toEqual(['food-b:2026-06:warning'])
    expect(pendingBudgetAlerts(p, new Set(first.keys), now).alerts).toHaveLength(0)
  })

  it('escalates from warning to over', () => {
    const over = [budgetProgress(b(3_000), txs, now)]
    const r = pendingBudgetAlerts(over, new Set(['food-b:2026-06:warning']), now)
    expect(r.alerts.map((a) => a.level)).toEqual(['over'])
    expect(r.keys).toEqual(['food-b:2026-06:over'])
  })

  it('going straight to over marks warning as sent too', () => {
    const r = pendingBudgetAlerts([budgetProgress(b(3_000), txs, now)], new Set(), now)
    expect(r.alerts).toHaveLength(1)
    expect(r.keys).toEqual(['food-b:2026-06:over', 'food-b:2026-06:warning'])
  })

  it('fires again in a new period', () => {
    const p = [budgetProgress(b(3_000), txs, now)]
    const r = pendingBudgetAlerts(p, new Set(['food-b:2026-05:over', 'food-b:2026-05:warning']), now)
    expect(r.alerts).toHaveLength(1)
  })

  it('ignores budgets that are ok', () => {
    expect(pendingBudgetAlerts([budgetProgress(b(100_000), txs, now)], new Set(), now).alerts).toHaveLength(0)
  })
})

describe('incomeUse', () => {
  it('gives the share of income spent and kept', () => {
    expect(incomeUse({ income: 100_000, expense: 72_000 })).toEqual({ spent: 72, kept: 28 })
    expect(incomeUse({ income: 100_000, expense: 128_000 })).toEqual({ spent: 128, kept: 0 })
    expect(incomeUse({ income: 100_000, expense: 0 })).toEqual({ spent: 0, kept: 100 })
  })

  it('has no answer without income', () => {
    expect(incomeUse({ income: 0, expense: 5_000 })).toBeUndefined()
  })
})

describe('balance after a draft', () => {
  const cash: Account = { ...acc('cash', 1_000), kind: 'cash' }
  const wallet: Account = { ...acc('wallet', 500), kind: 'wallet' }
  const visa: Account = { ...acc('visa', -45_000), kind: 'card' }
  const all = [cash, wallet, visa]
  const spent = tx({ type: 'expense', amount: 500, accountId: 'cash' })

  it('applies the draft to the account', () => {
    expect(balanceAfter(cash, [], { type: 'expense', amount: 2_200, accountId: 'cash' })).toBe(-1_200)
    expect(balanceAfter(cash, [], { type: 'income', amount: 2_200, accountId: 'cash' })).toBe(3_200)
    expect(balanceAfter(cash, [], { type: 'transfer', amount: 300, accountId: 'cash', toAccountId: 'wallet' })).toBe(700)
    expect(balanceAfter(wallet, [], { type: 'transfer', amount: 300, accountId: 'cash', toAccountId: 'wallet' })).toBe(800)
  })

  it('leaves out the stored transaction an edit replaces', () => {
    expect(balanceAfter(cash, [spent], { type: 'expense', amount: 1_200, accountId: 'cash' })).toBe(-700)
    expect(balanceAfter(cash, [spent], { type: 'expense', amount: 1_200, accountId: 'cash' }, spent.id)).toBe(-200)
  })

  it('warns about an expense or transfer that overdraws cash or a wallet', () => {
    expect(overdrawAfter(all, [], { type: 'expense', amount: 2_200, accountId: 'cash' })).toEqual({ account: cash, balance: -1_200 })
    expect(overdrawAfter(all, [], { type: 'transfer', amount: 800, accountId: 'wallet', toAccountId: 'cash' })).toEqual({ account: wallet, balance: -300 })
    expect(overdrawAfter(all, [], { type: 'expense', amount: 1_000, accountId: 'cash' })).toBeUndefined()
  })

  it('stays quiet for cards, income, and an edit that still fits', () => {
    expect(overdrawAfter(all, [], { type: 'expense', amount: 2_000, accountId: 'visa' })).toBeUndefined()
    expect(overdrawAfter(all, [], { type: 'income', amount: 2_000, accountId: 'cash' })).toBeUndefined()
    expect(overdrawAfter(all, [], { type: 'expense', amount: 0, accountId: 'cash' })).toBeUndefined()
    // Cash has 500 left after `spent`. Changing it to 900 leaves 100; counted twice it would be -400.
    expect(overdrawAfter(all, [spent], { type: 'expense', amount: 900, accountId: 'cash' }, spent.id)).toBeUndefined()
    expect(overdrawAfter(all, [spent], { type: 'expense', amount: 900, accountId: 'cash' })?.balance).toBe(-400)
    expect(overdrawAfter(all, [], { type: 'expense', amount: 2_200, accountId: 'gone' })).toBeUndefined()
  })
})

describe('balanceHistory', () => {
  const at = (m: number, d: number) => new Date(2026, m, d).getTime()
  const history = [
    tx({ type: 'income', amount: 50_000, accountId: 'a', date: at(0, 10) }),
    tx({ type: 'expense', amount: 20_000, accountId: 'a', date: at(1, 5) }),
    tx({ type: 'transfer', amount: 10_000, accountId: 'a', toAccountId: 'b', date: at(1, 20) }),
    tx({ type: 'transfer', amount: 5_000, accountId: 'a', toAccountId: 'gone', date: at(2, 2) }),
  ]

  it('adds up every account at each moment, starting from the initial balances', () => {
    expect(balanceHistory([acc('a', 1_000), acc('b', 2_000)], history, [at(0, 1), at(0, 31), at(1, 28), at(2, 31)])).toEqual([3_000, 53_000, 33_000, 28_000])
  })

  it('does not depend on the order of the transactions', () => {
    expect(balanceHistory([acc('a')], [...history].reverse(), [at(0, 31), at(1, 10)])).toEqual([50_000, 30_000])
  })
})

describe('categoryHistory', () => {
  const at = (m: number, d = 10) => new Date(2026, m, d).getTime()
  const spent = [
    tx({ type: 'expense', amount: 100, accountId: 'a', categoryId: 'food', date: at(3) }),
    tx({ type: 'expense', amount: 50, accountId: 'a', categoryId: 'food', date: at(5, 1) }),
    tx({ type: 'expense', amount: 25, accountId: 'a', categoryId: 'food', date: at(5, 30) }),
    tx({ type: 'expense', amount: 999, accountId: 'a', categoryId: 'bus', date: at(5) }),
    tx({ type: 'income', amount: 999, accountId: 'a', categoryId: 'food', date: at(5) }),
    tx({ type: 'expense', amount: 999, accountId: 'a', categoryId: 'food', date: at(2) }),
  ]

  it('adds up one category per month, oldest first, ending this month', () => {
    expect(categoryHistory(spent, 'food', 3, at(5, 15))).toEqual([
      { key: '2026-04', label: 'Apr', spent: 100 },
      { key: '2026-05', label: 'May', spent: 0 },
      { key: '2026-06', label: 'Jun', spent: 75 },
    ])
  })
})

describe('monthShares', () => {
  it('measures spending and what is left against the income', () => {
    expect(monthShares({ income: 1_000, expense: 250 })).toEqual({ income: 1, spent: 0.25, left: 0.75, over: false })
  })

  it('flags spending above the income and shows how far past it went', () => {
    expect(monthShares({ income: 1_000, expense: 1_500 })).toEqual({ income: 1, spent: 1, left: 0.5, over: true })
    expect(monthShares({ income: 1_000, expense: 9_000 }).left).toBe(1)
  })

  it('works without income', () => {
    expect(monthShares({ income: 0, expense: 0 })).toEqual({ income: 0, spent: 0, left: 0, over: false })
    expect(monthShares({ income: 0, expense: 300 })).toEqual({ income: 0, spent: 1, left: 1, over: true })
  })
})
