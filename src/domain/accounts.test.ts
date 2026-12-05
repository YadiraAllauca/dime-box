import { oldestAccount, sortAccountsByName } from './accounts'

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
