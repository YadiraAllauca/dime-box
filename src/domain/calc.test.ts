import { calcPress, calcResult, calcStart, type CalcState } from './calc'

const type = (keys: string, start: CalcState = calcStart()) =>
  keys.split(' ').reduce((s, k) => calcPress(s, k), start)

describe('keypad calculator', () => {
  it('adds and subtracts in cents', () => {
    // 12.50 + 8.30 − 0.80
    expect(calcResult(type('1 2 5 0 + 8 3 0 − 8 0'))).toBe(2_000)
  })

  it('multiplies and divides with precedence and rounding to the cent', () => {
    // 1.00 + 4.50 × 3 = 14.50 (quantity after ×)
    expect(calcResult(type('1 0 0 + 4 5 0 × 3'))).toBe(1_450)
    // 10.00 ÷ 3 = 3.33
    expect(calcResult(type('1 0 0 0 ÷ 3'))).toBe(333)
    // 20.00 ÷ 3 = 6.67 (half up)
    expect(calcResult(type('2 0 0 0 ÷ 3'))).toBe(667)
  })

  it('ignores division by zero and replaces repeated operators', () => {
    expect(calcResult(type('5 0 0 ÷'))).toBe(500)
    const s = type('5 0 0 + ×')
    expect(s.ops).toEqual(['×'])
    expect(calcResult(type('5 0 0 + × 2'))).toBe(1_000)
  })

  it('backspace walks back through operators', () => {
    const s = type('5 0 0 + 2 back back')
    expect(s).toEqual({ terms: [], ops: [], current: 500 })
  })

  it('= collapses to the result and keeps going', () => {
    const s = type('5 0 0 + 2 5 0 =')
    expect(s).toEqual({ terms: [], ops: [], current: 750 })
    expect(calcResult(type('× 2', s))).toBe(1_500)
  })

  it('starts from an existing amount', () => {
    expect(calcResult(type('+ 1 0 0', calcStart(2_499)))).toBe(2_599)
  })
})
