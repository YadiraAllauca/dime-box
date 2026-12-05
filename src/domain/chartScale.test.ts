import { chartTop } from './chartScale'

describe('chartTop', () => {
  it('uses the largest value when values are comparable', () => {
    expect(chartTop([100, 250, 0, 180])).toEqual({ top: 250, capped: false })
  })

  it('caps the scale when one value dwarfs the rest', () => {
    expect(chartTop([200, 1_590_000, 350, 120])).toEqual({ top: 420, capped: true })
  })

  it('handles a single value and an empty chart', () => {
    expect(chartTop([0, 500, 0])).toEqual({ top: 500, capped: false })
    expect(chartTop([0, 0])).toEqual({ top: 1, capped: false })
  })
})
