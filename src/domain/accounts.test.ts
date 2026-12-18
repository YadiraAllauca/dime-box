import { canBeNegative, needsBalanceCheck, oldestAccount, sortAccountsByName, startingBalanceFor, walletSplit } from './accounts'

const acc = (name: string, createdAt: number) => ({ name, createdAt })

describe('sortAccountsByName', () => {
  it('sorts alphabetically, ignoring case and accents, with numbers in order', () => {
    const list = [acc('savings', 1), acc('Bank 10', 2), acc('Cash', 0), acc('Ahorro', 3), acc('bank 2', 4), acc('Éxito', 5)]
    expect(sortAccountsByName(list).map((a) => a.name)).toEqual(['Ahorro', 'bank 2', 'Bank 10', 'Cash', 'Éxito', 'savings'])
  })

  it('keeps the oldest first when names are equal, and does not change the input', () => {
    const list = [acc('Cash', 2), acc('cash', 1)]
    expect(sortAccountsByName(list).map((a) => a.createdAt)).toEqual([1, 2])
    expect(list.map((a) => a.createdAt)).toEqual([2, 1])
  })
})

describe('oldestAccount', () => {
  it('returns the first created account', () => {
    expect(oldestAccount([acc('B', 5), acc('A', 3), acc('C', 9)])?.name).toBe('A')
    expect(oldestAccount([])).toBeUndefined()
  })
})

describe('negative balances', () => {
  it('allows them on cards, other and the internal loan account only', () => {
    expect((['cash', 'bank', 'savings', 'wallet'] as const).map(canBeNegative)).toEqual([false, false, false, false])
    expect((['card', 'other', 'loan'] as const).map(canBeNegative)).toEqual([true, true, true])
  })

  it('flags an account that is below zero and should not be', () => {
    expect(needsBalanceCheck({ kind: 'cash' }, -1)).toBe(true)
    expect(needsBalanceCheck({ kind: 'wallet' }, 0)).toBe(false)
    expect(needsBalanceCheck({ kind: 'bank' }, 500)).toBe(false)
    expect(needsBalanceCheck({ kind: 'card' }, -45_000)).toBe(false)
    expect(needsBalanceCheck({ kind: 'other' }, -1)).toBe(false)
  })

  it('moves the starting balance by the gap to the real balance', () => {
    expect(startingBalanceFor({ initialBalance: 0 }, -1_200, 3_000)).toBe(4_200)
    expect(startingBalanceFor({ initialBalance: 5_000 }, -1_200, 0)).toBe(6_200)
    expect(startingBalanceFor({ initialBalance: 5_000 }, 2_000, 1_999)).toBe(4_999)
  })
})

describe('walletSplit', () => {
  const accounts = [
    { id: 'bank', kind: 'bank' },
    { id: 'cash', kind: 'cash' },
    { id: 'fund', kind: 'savings' },
    { id: 'visa', kind: 'card' },
    { id: 'lent', kind: 'loan' },
  ] as const
  const balances = new Map([['bank', 324_000], ['cash', 18_000], ['fund', 150_000], ['visa', -42_000], ['lent', 20_000]])

  it('groups balances by purpose and takes what is owed off what the user has', () => {
    expect(walletSplit(accounts, balances, 65_000)).toEqual({ toSpend: 342_000, saved: 150_000, lent: 20_000, owed: 107_000, have: 512_000, yours: 405_000 })
  })

  it('counts a card in the user\'s favour as money to spend', () => {
    expect(walletSplit([{ id: 'visa', kind: 'card' }], new Map([['visa', 5_000]]), 0)).toMatchObject({ toSpend: 5_000, owed: 0, yours: 5_000 })
  })
})
