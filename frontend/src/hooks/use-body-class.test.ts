// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useBodyClass } from './use-body-class'

describe('useBodyClass', () => {
  it('puts the class on the body while mounted and takes it off on unmount', () => {
    const { unmount } = renderHook(() => useBodyClass('reserve-a reserve-b'))
    expect(document.body.classList.contains('reserve-a')).toBe(true)
    expect(document.body.classList.contains('reserve-b')).toBe(true)

    unmount()
    expect(document.body.classList.contains('reserve-a')).toBe(false)
    expect(document.body.classList.contains('reserve-b')).toBe(false)
  })

  it('swaps the class when it changes', () => {
    const { rerender } = renderHook(({ value }) => useBodyClass(value), {
      initialProps: { value: 'one' },
    })
    rerender({ value: 'two' })
    expect(document.body.classList.contains('one')).toBe(false)
    expect(document.body.classList.contains('two')).toBe(true)
  })
})
