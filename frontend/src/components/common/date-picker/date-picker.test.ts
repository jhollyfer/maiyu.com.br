import { describe, expect, it } from 'vitest'

import {
  TypedDay,
  fromWire,
  toWire,
} from '#/components/common/date-picker/date-picker'

/**
 * The `DatePicker` round trip in isolation: `YYYY-MM-DD` -> `Date` -> `YYYY-MM-DD`
 * must return the same day, in any time zone.
 *
 * It is the only point of the component that is not markup, and it is what breaks
 * silently: swapping `fromWire` for `new Date(iso)` passes at zero offset and returns the
 * previous day all over Brazil. The test runs the conversion both ways and
 * demands the difference.
 */
function roundTrip(iso: string): string {
  const day = fromWire(iso)
  if (!day) return ''

  return toWire(day)
}

describe('DatePicker, date round trip', () => {
  it('when given a day, it returns the same day it received', () => {
    expect(roundTrip('2026-07-31')).toBe('2026-07-31')
    expect(roundTrip('2026-01-01')).toBe('2026-01-01')
    expect(roundTrip('2026-12-31')).toBe('2026-12-31')
  })

  it('when given a leap-year 29 February, it does not lose it', () => {
    expect(roundTrip('2028-02-29')).toBe('2028-02-29')
  })

  it('when the value is an ISO date, `new Date(iso)` is the wrong path and is not used', () => {
    // UTC midnight read in the local zone. In a negative offset it falls on the previous day;
    // at zero or positive offset it coincides. The assertion that holds in both cases is
    // that `fromWire` is never **behind** the requested day.
    expect(fromWire('2026-07-31')?.getDate()).toBe(31)
  })

  it('when the date is invalid or empty, it becomes undefined', () => {
    expect(fromWire('')).toBeUndefined()
    expect(fromWire('2026-02-30')).toBeUndefined()
  })
})

describe('TypedDay', () => {
  it('masks what is typed as dd/mm/yyyy and reads it back as the wire day', () => {
    expect(TypedDay.mask('3107')).toBe('31/07')
    expect(TypedDay.parse(TypedDay.mask('31072026'))).toBe('2026-07-31')
    expect(TypedDay.format('2026-07-31')).toBe('31/07/2026')
  })

  it('an incomplete or impossible day is not a value', () => {
    expect(TypedDay.parse('31/07/20')).toBeNull()
    expect(TypedDay.parse('31/02/2026')).toBeNull()
  })

  it('a typed period comes out in order, and one day alone is a one-day period', () => {
    const typed = TypedDay.maskRange('3107202601072026')
    expect(typed).toBe('31/07/2026 - 01/07/2026')
    expect(TypedDay.parseRange(typed)).toEqual({
      from: '2026-07-01',
      to: '2026-07-31',
    })
    expect(TypedDay.parseRange('01/07/2026')).toEqual({
      from: '2026-07-01',
      to: '2026-07-01',
    })
    expect(TypedDay.parseRange('01/07/2026 - 3')).toBeNull()
  })

  it('formats a period with the separator, and a one-day period as one day', () => {
    expect(TypedDay.formatRange({ from: '2026-07-01', to: '2026-07-31' })).toBe(
      '01/07/2026 - 31/07/2026',
    )
    expect(TypedDay.formatRange({ from: '2026-07-01', to: '2026-07-01' })).toBe(
      '01/07/2026',
    )
    expect(TypedDay.formatRange(null)).toBe('')
  })
})
