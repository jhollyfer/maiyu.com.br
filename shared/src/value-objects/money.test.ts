import { describe, expect, it } from 'vitest'

import { Money } from './money.js'

/** The amount of a valid number of cents, or a failed test. */
function cents(value: number): Money {
  const result = Money.ofCents(value)
  if (result.isLeft()) throw new Error(`fixture: ${value} is not money`)
  return result.value
}

describe('Money', () => {
  it('when the cents are a whole number of at least zero, it is born', () => {
    expect(Money.ofCents(0).isRight()).toBe(true)
    expect(Money.ofCents(4990).isRight()).toBe(true)
  })

  it('when the cents are fractional, negative or past the safe range, it is MONEY_INVALID', () => {
    for (const value of [10.5, -1, Number.MAX_SAFE_INTEGER + 1, Number.NaN]) {
      const result = Money.ofCents(value)

      expect(result.isLeft(), String(value)).toBe(true)
      if (result.isLeft()) expect(result.value.code).toBe('MONEY_INVALID')
    }
  })

  it('when two amounts are added, the sum is exact in cents', () => {
    const sum = cents(10).add(cents(20))

    expect(sum.isRight() && sum.value.equals(cents(30))).toBe(true)
  })

  it('when the sum leaves the safe range, it is refused instead of rounded', () => {
    expect(cents(Number.MAX_SAFE_INTEGER).add(cents(1)).isLeft()).toBe(true)
  })

  it('when more is subtracted than there is, it is MONEY_NEGATIVE', () => {
    const result = cents(10).subtract(cents(11))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) expect(result.value.code).toBe('MONEY_NEGATIVE')
    expect(cents(10).subtract(cents(10)).isRight()).toBe(true)
  })

  it('when multiplied by a quantity, only a whole quantity of at least zero is accepted', () => {
    const triple = cents(1250).times(3)

    expect(triple.isRight() && triple.value.cents).toBe(3750)
    expect(cents(1250).times(1.5).isLeft()).toBe(true)
    expect(cents(1250).times(-1).isLeft()).toBe(true)
  })

  it('when there is nothing, zero is the neutral amount', () => {
    const sum = Money.zero().add(cents(7))

    expect(sum.isRight() && sum.value.equals(cents(7))).toBe(true)
  })

  it('when a percentage is taken, it rounds half up to the cent', () => {
    const percent = (amount: number, bps: number): unknown =>
      cents(amount).percentOf(bps).value

    expect(percent(1005, 1250)).toEqual(cents(126)) // 125.625
    expect(percent(1003, 1250)).toEqual(cents(125)) // 125.375
    expect(percent(1004, 1250)).toEqual(cents(126)) // 125.5 exactly
    expect(percent(1, 4999)).toEqual(cents(0)) // 0.4999
    expect(percent(9500, 0)).toEqual(cents(0))
    expect(percent(100, 10_000)).toEqual(cents(100))
  })

  it('when the percentage is taken at the safe limit, no cent is lost', () => {
    const full = cents(Number.MAX_SAFE_INTEGER).percentOf(10_000)
    const half = cents(Number.MAX_SAFE_INTEGER).percentOf(5000)

    expect(full.isRight() && full.value.cents).toBe(Number.MAX_SAFE_INTEGER)
    expect(half.isRight() && half.value.cents).toBe(4503599627370496)
  })

  it('when the basis points are outside 0 to 10000, it is MONEY_BPS_INVALID', () => {
    for (const bps of [-1, 10_001, 1.5, Number.NaN]) {
      expect(cents(100).percentOf(bps).value, String(bps)).toEqual({
        code: 'MONEY_BPS_INVALID',
      })
      expect(Money.checkBps(bps).value).toEqual({ code: 'MONEY_BPS_INVALID' })
    }
    expect(Money.checkBps(0).value).toBe(0)
    expect(Money.checkBps(10_000).value).toBe(10_000)
  })
})
