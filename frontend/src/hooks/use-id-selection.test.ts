// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useIdSelection } from './use-id-selection'

describe('useIdSelection', () => {
  it('picks and drops ids one by one', () => {
    const { result } = renderHook(() => useIdSelection('page-1'))

    act(() => result.current.toggle('a', true))
    act(() => result.current.toggle('b', true))
    act(() => result.current.toggle('a', false))

    expect([...result.current.ids]).toEqual(['b'])
    expect(result.current.isSelected('b')).toBe(true)
    expect(result.current.count).toBe(1)
  })

  it('selects and clears every id on screen at once', () => {
    const { result } = renderHook(() => useIdSelection('page-1'))

    act(() => result.current.setMany(['a', 'b', 'c'], true))
    expect(result.current.count).toBe(3)

    act(() => result.current.setMany(['a', 'b'], false))
    expect([...result.current.ids]).toEqual(['c'])

    act(() => result.current.clear())
    expect(result.current.count).toBe(0)
  })

  it('reads as empty as soon as the reset key changes, and starts over under the new one', () => {
    const { result, rerender } = renderHook(
      ({ resetKey }) => useIdSelection(resetKey),
      { initialProps: { resetKey: 'page-1' } },
    )

    act(() => result.current.toggle('a', true))
    rerender({ resetKey: 'page-2' })
    expect(result.current.count).toBe(0)

    act(() => result.current.toggle('b', true))
    expect([...result.current.ids]).toEqual(['b'])

    // Back to the first key: what was picked there does not come back.
    rerender({ resetKey: 'page-1' })
    expect(result.current.count).toBe(0)
  })

  it('drops from the selection and the count a picked card that left the screen', () => {
    const { result, rerender } = renderHook(
      ({ visible }) => useIdSelection('page-1', visible),
      { initialProps: { visible: ['a', 'b', 'c'] } },
    )

    act(() => result.current.setMany(['a', 'b'], true))
    rerender({ visible: ['a', 'c'] })

    expect([...result.current.ids]).toEqual(['a'])
    expect(result.current.count).toBe(1)
    expect(result.current.isSelected('b')).toBe(false)
  })

  it('the next write forgets a card that left, so it does not come back picked', () => {
    const { result, rerender } = renderHook(
      ({ visible }) => useIdSelection('page-1', visible),
      { initialProps: { visible: ['a', 'b', 'c'] } },
    )

    act(() => result.current.setMany(['a', 'b'], true))
    rerender({ visible: ['a', 'c'] })
    act(() => result.current.toggle('c', true))
    rerender({ visible: ['a', 'b', 'c'] })

    expect([...result.current.ids].sort()).toEqual(['a', 'c'])
    expect(result.current.isSelected('b')).toBe(false)
  })

  it('clearing the ones on screen also clears the ones that left', () => {
    const { result, rerender } = renderHook(
      ({ visible }) => useIdSelection('page-1', visible),
      { initialProps: { visible: ['a', 'b'] } },
    )

    act(() => result.current.setMany(['a', 'b'], true))
    rerender({ visible: ['a'] })
    act(() => result.current.setMany(['a'], false))
    rerender({ visible: ['a', 'b'] })

    expect(result.current.count).toBe(0)
  })
})
