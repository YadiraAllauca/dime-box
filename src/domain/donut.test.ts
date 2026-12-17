import { donutSlices } from './donut'

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

describe('donutSlices', () => {
  it('splits the arc by value', () => {
    expect(donutSlices([['food', 750], ['bus', 250]])).toEqual([
      { id: 'food', value: 750, arc: 0.75 },
      { id: 'bus', value: 250, arc: 0.25 },
    ])
  })

  it('groups what does not fit into one last slice', () => {
    const slices = donutSlices([['a', 400], ['b', 300], ['c', 200], ['d', 60], ['e', 40]], 3)
    expect(slices.map((s) => [s.id, s.value])).toEqual([['a', 400], ['b', 300], [null, 300]])
  })

  it('keeps a tiny slice visible and still fills the arc exactly', () => {
    const slices = donutSlices([['a', 9_900], ['b', 100]])
    expect(slices[1]!.arc).toBe(0.09)
    expect(sum(slices.map((s) => s.arc))).toBeCloseTo(1)
  })

  it('ignores empty values and returns nothing without data', () => {
    expect(donutSlices([['a', 0]])).toEqual([])
    expect(donutSlices([])).toEqual([])
  })
})
