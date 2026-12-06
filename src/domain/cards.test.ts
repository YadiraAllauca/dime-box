import { availableCredit, cardReminders, cardsDueSoon, cardStatus, cycleAt, cycleSpending, dueText, nextCycle, owedAt, previousCycle } from './cards'
import type { Account, Transaction } from './types'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()
const endOf = (y: number, m: number, d: number) => new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
const startOf = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime()

const visa: Account = { id: 'visa', name: 'Visa', kind: 'card', currency: 'USD', initialBalance: 0, archived: false, createdAt: 0, card: { closingDay: 15, dueDay: 5, payFromAccountId: 'bank' } }
const days = { closingDay: 15, dueDay: 5 }

let n = 0
const tx = (p: Partial<Transaction> & Pick<Transaction, 'type' | 'amount' | 'date'>): Transaction => ({ id: `t${n++}`, accountId: 'visa', source: 'manual', createdAt: 0, updatedAt: 0, ...p })
const buy = (amount: number, date: number, categoryId = 'food') => tx({ type: 'expense', amount, date, categoryId })
const pay = (amount: number, date: number) => tx({ type: 'transfer', amount, date, accountId: 'bank', toAccountId: 'visa' })

describe('cycleAt', () => {
  it('runs from the day after one closing through the next, due on the first due day after it', () => {
    expect(cycleAt(days, at(2026, 11, 25))).toEqual({ start: startOf(2026, 11, 16), end: endOf(2026, 12, 15), dueDate: at(2027, 1, 5) })
    // The closing day itself still belongs to the cycle that closes on it.
    expect(cycleAt(days, at(2026, 11, 15, 23))).toEqual({ start: startOf(2026, 10, 16), end: endOf(2026, 11, 15), dueDate: at(2026, 12, 5) })
  })

  it('puts the due date in the same month when the due day comes after the closing day', () => {
    expect(cycleAt({ closingDay: 5, dueDay: 25 }, at(2026, 12, 1)).dueDate).toBe(at(2026, 12, 25))
  })

  it('closes on the last day of a shorter month', () => {
    const c = cycleAt({ closingDay: 31, dueDay: 31 }, at(2027, 2, 10))
    expect(c).toEqual({ start: startOf(2027, 2, 1), end: endOf(2027, 2, 28), dueDate: at(2027, 3, 31) })
    expect(nextCycle({ closingDay: 31, dueDay: 31 }, c)).toMatchObject({ start: startOf(2027, 3, 1), end: endOf(2027, 3, 31) })
  })

  it('steps across a year change in both directions', () => {
    const jan = cycleAt(days, at(2027, 1, 2))
    expect(jan).toMatchObject({ start: startOf(2026, 12, 16), end: endOf(2027, 1, 15) })
    expect(previousCycle(days, jan)).toMatchObject({ start: startOf(2026, 11, 16), end: endOf(2026, 12, 15) })
    expect(nextCycle(days, previousCycle(days, jan))).toEqual(jan)
  })
})

describe('cardStatus', () => {
  const nov20 = at(2026, 11, 20)

  it('has nothing to say without a closing and due day, or for other kinds', () => {
    expect(cardStatus({ ...visa, card: { creditLimit: 1 } }, [], nov20)).toBeUndefined()
    expect(cardStatus({ ...visa, kind: 'bank' }, [], nov20)).toBeUndefined()
  })

  it('takes the statement from what was owed at the closing; later purchases wait for the next one', () => {
    const txs = [buy(32_000, at(2026, 11, 10)), buy(5_000, nov20)]
    expect(cardStatus(visa, txs, nov20)).toMatchObject({ owed: 37_000, statement: 32_000, due: 32_000, daysLeft: 15 })
    expect(cardStatus(visa, txs, nov20)!.last.dueDate).toBe(at(2026, 12, 5))
  })

  it('lowers what is due with payments and refunds after the closing, never below zero', () => {
    const txs = [buy(32_000, at(2026, 11, 10)), buy(5_000, nov20)]
    const dec1 = at(2026, 12, 1)
    expect(cardStatus(visa, [...txs, pay(10_000, dec1)], dec1)).toMatchObject({ due: 22_000, owed: 27_000 })
    expect(cardStatus(visa, [...txs, pay(32_000, dec1)], dec1)).toMatchObject({ due: 0, owed: 5_000 })
    expect(cardStatus(visa, [...txs, tx({ type: 'income', amount: 2_000, date: dec1 }), pay(40_000, dec1)], dec1)).toMatchObject({ due: 0, owed: 0 })
  })

  it('follows an edited old purchase and includes the starting balance', () => {
    expect(cardStatus({ ...visa, initialBalance: -10_000 }, [buy(6_000, at(2026, 11, 10))], nov20)).toMatchObject({ statement: 16_000, due: 16_000 })
    expect(owedAt({ id: 'visa', initialBalance: 500 }, [])).toBe(0)
  })

  it('rolls an unpaid statement into the next one', () => {
    const s = cardStatus(visa, [buy(32_000, at(2026, 11, 10)), buy(5_000, nov20)], at(2026, 12, 16))!
    expect(s).toMatchObject({ statement: 37_000, due: 37_000 })
    expect(s.last.dueDate).toBe(at(2027, 1, 5))
  })
})

describe('cycleSpending and available credit', () => {
  it('sums the purchases of a cycle by category, largest first', () => {
    const cycle = cycleAt(days, at(2026, 11, 25))
    const txs = [buy(3_000, at(2026, 11, 18), 'transport'), buy(5_000, at(2026, 11, 20)), buy(9_000, at(2026, 11, 10)), pay(1_000, at(2026, 11, 20)), tx({ type: 'expense', amount: 700, date: at(2026, 11, 21), accountId: 'cash', categoryId: 'food' })]
    expect(cycleSpending('visa', cycle, txs)).toEqual({ total: 8_000, byCategory: [['food', 5_000], ['transport', 3_000]] })
    expect(cycleSpending('visa', previousCycle(days, cycle), txs).total).toBe(9_000)
  })

  it('subtracts what is owed from the limit', () => {
    expect(availableCredit({ card: { creditLimit: 200_000 } }, 37_000)).toBe(163_000)
    expect(availableCredit({ card: {} }, 37_000)).toBeUndefined()
  })
})

describe('reminders', () => {
  const txs = [buy(32_000, at(2026, 11, 10))]

  it('lists cards due within 3 days or overdue, until they are paid', () => {
    expect(cardsDueSoon([visa], txs, at(2026, 12, 1))).toEqual([])
    expect(cardsDueSoon([visa], txs, at(2026, 12, 2))).toMatchObject([{ due: 32_000, daysLeft: 3, dueDate: at(2026, 12, 5) }])
    expect(cardsDueSoon([visa], txs, at(2026, 12, 7))).toMatchObject([{ daysLeft: -2 }])
    expect(cardsDueSoon([visa], [...txs, pay(32_000, at(2026, 12, 1))], at(2026, 12, 2))).toEqual([])
    expect(cardsDueSoon([{ ...visa, archived: true }], txs, at(2026, 12, 2))).toEqual([])
    expect([dueText(3), dueText(1), dueText(0), dueText(-1), dueText(-4)]).toEqual(['due in 3 days', 'due tomorrow', 'due today', 'overdue by 1 day', 'overdue by 4 days'])
  })

  it('plans the closing, 3 days before and the due day for the statement and the cycle in progress', () => {
    const plan = cardReminders([visa], [...txs, buy(5_000, at(2026, 11, 20))], at(2026, 11, 20), 'USD')
    expect(plan.map((r) => [r.key, r.at])).toEqual([
      ['card:visa:2026-11-15:closed', at(2026, 11, 16, 9)],
      ['card:visa:2026-11-15:soon', at(2026, 12, 2, 9)],
      ['card:visa:2026-11-15:due', at(2026, 12, 5, 9)],
      ['card:visa:2026-12-15:closed', at(2026, 12, 16, 9)],
      ['card:visa:2026-12-15:soon', at(2027, 1, 2, 9)],
      ['card:visa:2026-12-15:due', at(2027, 1, 5, 9)],
    ])
    expect(plan[0]).toMatchObject({ title: 'Visa closed', body: '$320.00 due on Dec 5' })
    expect(plan[3]).toMatchObject({ body: '$370.00 due on Jan 5' })
  })

  it('plans nothing for a paid statement', () => {
    const plan = cardReminders([visa], [...txs, pay(32_000, at(2026, 12, 1))], at(2026, 12, 1), 'USD')
    expect(plan).toEqual([])
  })
})
