import { keypadAppend } from './money'
import type { Minor } from './types'

/**
 * Keypad calculator. Amounts are typed "cash register" style (digits shift in
 * from the cents). The operand after × or ÷ is a whole quantity ("× 3"), so
 * math stays in integer minor units; quotients round half away from zero.
 */
export type Op = '+' | '−' | '×' | '÷'

export interface CalcState {
  terms: Minor[]
  ops: Op[]
  current: Minor
}

const LIMIT = 99_999_999_999

export const calcStart = (value: Minor = 0): CalcState => ({ terms: [], ops: [], current: value })

const roundDiv = (n: number, d: number): number => Math.sign(n) * Math.sign(d) * Math.round(Math.abs(n) / Math.abs(d))

/** Result with × and ÷ before + and −. Dividing by zero leaves the left side unchanged. */
export function calcResult(s: CalcState): Minor {
  const terms = [...s.terms, s.current]
  const sums: Minor[] = [terms[0]!]
  const signs: Array<1 | -1> = [1]
  s.ops.forEach((op, i) => {
    const right = terms[i + 1]!
    if (op === '×') sums[sums.length - 1] = sums[sums.length - 1]! * right
    else if (op === '÷') {
      if (right !== 0) sums[sums.length - 1] = roundDiv(sums[sums.length - 1]!, right)
    } else {
      sums.push(right)
      signs.push(op === '+' ? 1 : -1)
    }
  })
  const total = sums.reduce((acc, v, i) => acc + signs[i]! * v, 0)
  return Math.max(-LIMIT, Math.min(LIMIT, total))
}

/** True when the operand being typed is a quantity (after × or ÷), not money. */
export const isQuantity = (s: CalcState, index = s.terms.length): boolean => {
  const op = s.ops[index - 1]
  return op === '×' || op === '÷'
}

export function calcPress(s: CalcState, key: string): CalcState {
  if (key === '+' || key === '−' || key === '×' || key === '÷') {
    // Operator right after another operator replaces it.
    if (s.ops.length > 0 && s.current === 0) {
      return { ...s, ops: [...s.ops.slice(0, -1), key] }
    }
    return { terms: [...s.terms, s.current], ops: [...s.ops, key], current: 0 }
  }
  if (key === 'back') {
    if (s.current > 0) return { ...s, current: keypadAppend(s.current, 'back') }
    if (s.ops.length === 0) return s
    return { terms: s.terms.slice(0, -1), ops: s.ops.slice(0, -1), current: s.terms[s.terms.length - 1]! }
  }
  if (key === '=') return calcStart(Math.max(0, calcResult(s)))
  if (key === '00') return { ...s, current: keypadAppend(keypadAppend(s.current, '0'), '0') }
  return { ...s, current: keypadAppend(s.current, key) }
}
