import { canCreateCategory, searchCategories } from './categorySearch'

const cat = (name: string, kind: 'expense' | 'income' = 'expense', archived = false) => ({ name, kind, archived })
const all = [cat('Travel'), cat('Café'), cat('Coffee beans'), cat('Salary', 'income'), cat('Coffins', 'expense', true)]
const names = (list: Array<{ name: string }>) => list.map((c) => c.name)

describe('searchCategories', () => {
  it('returns every active category of the kind, sorted by name, for an empty query', () => {
    expect(names(searchCategories(all, 'expense', ''))).toEqual(['Café', 'Coffee beans', 'Travel'])
    expect(names(searchCategories(all, 'income', '  '))).toEqual(['Salary'])
  })

  it('matches part of the name and leaves archived ones out', () => {
    expect(names(searchCategories(all, 'expense', 'cof'))).toEqual(['Coffee beans'])
  })

  it('ignores case and accents', () => {
    expect(names(searchCategories(all, 'expense', 'CAFE'))).toEqual(['Café'])
  })
})

describe('canCreateCategory', () => {
  it('rejects a blank name', () => {
    expect(canCreateCategory(all, 'expense', '   ')).toBe(false)
  })

  it('rejects a name that already exists, ignoring case and accents', () => {
    expect(canCreateCategory(all, 'expense', ' cafe ')).toBe(false)
  })

  it('accepts a new name, a partial match, another kind or an archived name', () => {
    expect(canCreateCategory(all, 'expense', 'Parking')).toBe(true)
    expect(canCreateCategory(all, 'expense', 'Coffee')).toBe(true)
    expect(canCreateCategory(all, 'expense', 'Salary')).toBe(true)
    expect(canCreateCategory(all, 'expense', 'Coffins')).toBe(true)
  })
})
