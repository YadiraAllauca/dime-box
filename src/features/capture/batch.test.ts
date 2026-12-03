import { parseBatch } from './batch'

describe('parseBatch', () => {
  it('splits, trims and drops empty or short parts', () => {
    expect(parseBatch('#Paid $5 at Starbucks ~~~ Paid $40 at Shell ~~~  ~~~ ok')).toEqual(['Paid $5 at Starbucks', 'Paid $40 at Shell'])
  })

  it('decodes percent-encoding and keeps raw text when decoding fails', () => {
    expect(parseBatch('Paid%20%2412.00%20at%20A%26B')).toEqual(['Paid $12.00 at A&B'])
    expect(parseBatch('Get 50% off at Shell')).toEqual(['Get 50% off at Shell'])
  })

  it('keeps # and & inside messages', () => {
    expect(parseBatch('#Chase: card #7024 used at H&M for $20')).toEqual(['Chase: card #7024 used at H&M for $20'])
  })

  it('removes duplicates within the batch and caps the size', () => {
    expect(parseBatch('Paid $5 ~~~ paid  $5 ~~~ Paid $6')).toEqual(['Paid $5', 'Paid $6'])
    expect(parseBatch(Array.from({ length: 80 }, (_, i) => `Paid $${i}`).join('~~~'))).toHaveLength(50)
  })
})
