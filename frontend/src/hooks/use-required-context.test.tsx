// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { useRequiredContext } from './use-required-context'

const NumberContext = React.createContext<number | null>(null)

describe('useRequiredContext', () => {
  it('returns the value inside the provider, a falsy one included', () => {
    const { result } = renderHook(
      () => useRequiredContext(NumberContext, 'Part', 'Root'),
      {
        wrapper: ({ children }) => (
          <NumberContext.Provider value={0}>{children}</NumberContext.Provider>
        ),
      },
    )

    expect(result.current).toBe(0)
  })

  it('names the part and the root outside the provider', () => {
    // React logs the error the render threw; the assertion is on the throw.
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    expect(() =>
      renderHook(() => useRequiredContext(NumberContext, 'Part', 'Root')),
    ).toThrow('`Part` must be used inside `Root`')

    vi.restoreAllMocks()
  })
})
