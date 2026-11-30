// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PressedPointer } from './pressed-pointer'

function press(type: 'pointerdown' | 'pointerup' | 'pointercancel'): void {
  window.dispatchEvent(new Event(type))
}

beforeEach(() => {
  vi.useFakeTimers()
  // Installs the listeners; nothing is held yet.
  PressedPointer.afterRelease(() => undefined)
})

afterEach(() => {
  // Leaves no press behind for the next test.
  press('pointerup')
  vi.runAllTimers()
  vi.useRealTimers()
})

describe('PressedPointer', () => {
  it('runs at once when no pointer is held (a keyboard blur)', () => {
    const run = vi.fn()

    PressedPointer.afterRelease(run)

    expect(run).toHaveBeenCalledTimes(1)
  })

  it('holds the work while the pointer is down and runs it after the release and the click', () => {
    const run = vi.fn()

    press('pointerdown')
    PressedPointer.afterRelease(run)
    expect(run).not.toHaveBeenCalled()

    press('pointerup')
    // Still inside the dispatch of the release: the `mouseup` and the `click` come first.
    expect(run).not.toHaveBeenCalled()

    vi.runAllTimers()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('a cancelled press (scroll, lost capture) also lets the work go', () => {
    const run = vi.fn()

    press('pointerdown')
    PressedPointer.afterRelease(run)
    press('pointercancel')
    vi.runAllTimers()

    expect(run).toHaveBeenCalledTimes(1)
  })

  it('waits for every pointer of a multi-touch press', () => {
    const run = vi.fn()

    press('pointerdown')
    press('pointerdown')
    PressedPointer.afterRelease(run)

    press('pointerup')
    vi.runAllTimers()
    expect(run).not.toHaveBeenCalled()

    press('pointerup')
    vi.runAllTimers()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('runs each held work once, in order', () => {
    const order: Array<string> = []

    press('pointerdown')
    PressedPointer.afterRelease(() => order.push('a'))
    PressedPointer.afterRelease(() => order.push('b'))
    press('pointerup')
    vi.runAllTimers()
    press('pointerup')
    vi.runAllTimers()

    expect(order).toEqual(['a', 'b'])
  })
})
