import { describe, expect, it } from 'vitest'

import { optionOf } from './option-of'

describe('optionOf', () => {
  it('when the value is on the list, it returns it', () => {
    expect(optionOf(['A', 'B'], 'B')).toBe('B')
  })

  it('when the value is empty or outside the list, it becomes undefined', () => {
    expect(optionOf(['A', 'B'], '')).toBeUndefined()
    expect(optionOf(['A', 'B'], 'C')).toBeUndefined()
  })
})
