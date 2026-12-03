import { formatMoney, keypadAppend, parseAmount, splitMoney } from './money'

describe('parseAmount', () => {
  it.each([
    ['1,234.56', 123456],
    ['1.234,56', 123456],
    ['$ 20', 2000],
    ['20.5', 2050],
    ['S/ 1,200', 120000],
    ['-45.10', -4510],
    ['abc', null],
  ])('parses %s', (input, expected) => {
    expect(parseAmount(input)).toBe(expected)
  })
})

describe('formatMoney', () => {
  it('formats minor units', () => {
    expect(formatMoney(1247036, 'USD')).toBe('$12,470.36')
  })
  it('adds sign when asked', () => {
    expect(formatMoney(-45820, 'USD', { sign: true })).toBe('-$458.20')
    expect(formatMoney(45820, 'USD', { sign: true })).toBe('+$458.20')
  })
})

describe('splitMoney', () => {
  it('splits whole and fraction', () => {
    expect(splitMoney(32400)).toEqual({ whole: '$324', fraction: '.00' })
  })
})

describe('keypadAppend', () => {
  it('appends digits as cents and deletes', () => {
    let v = 0
    for (const k of ['3', '2', '4', '0', '0']) v = keypadAppend(v, k)
    expect(v).toBe(32400)
    expect(keypadAppend(v, 'back')).toBe(3240)
  })
})
