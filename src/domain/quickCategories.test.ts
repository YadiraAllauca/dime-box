import { quickCategories } from './quickCategories'

const cat = (id: string, kind: 'expense' | 'income' = 'expense', archived = false) => ({ id, kind, archived })
const expenses = Array.from({ length: 10 }, (_, i) => cat(`e${i}`))
const all = [...expenses, cat('salary', 'income'), cat('gifts', 'income'), cat('old', 'expense', true)]
const ids = (list: Array<{ id: string }>) => list.map((c) => c.id)

describe('quickCategories', () => {
  it('shows the first seven of the kind when nothing has been used', () => {
    expect(ids(quickCategories(all, 'expense'))).toEqual(['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6'])
    expect(ids(quickCategories(all, 'income'))).toEqual(['salary', 'gifts'])
  })

  it('puts the most used first and never shows archived ones', () => {
    const usage = new Map([['e9', 5], ['e8', 9], ['old', 99]])
    expect(ids(quickCategories(all, 'expense', { usage }))).toEqual(['e8', 'e9', 'e0', 'e1', 'e2', 'e3', 'e4'])
  })

  it('always includes the selected category', () => {
    expect(ids(quickCategories(all, 'expense', { selectedId: 'e9' }))).toEqual(['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e9'])
    expect(ids(quickCategories(all, 'expense', { selectedId: 'e1' }))).toHaveLength(7)
    expect(ids(quickCategories(all, 'expense', { selectedId: 'old' }))).not.toContain('old')
  })
})
