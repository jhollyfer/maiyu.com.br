import { describe, expect, it } from 'vitest'

import { ClockFormat } from './clock-format'

describe('ClockFormat.duration', () => {
  it.each([
    [0, '0:00'],
    [65, '1:05'],
    [3599, '59:59'],
    [3661, '1:01:01'],
    [-5, '0:00'],
    [12.9, '0:12'],
  ])('when %s seconds, it reads %s', (seconds, text) => {
    expect(ClockFormat.duration(seconds)).toBe(text)
  })
})
