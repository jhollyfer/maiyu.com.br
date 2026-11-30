// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { createElement } from 'react'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { ResourceInvalidation, useInvalidate } from './invalidate'
import { TEST_RESOURCE } from './invalidate.fixtures'

// `vi.mock` is hoisted above the imports, so the keys its factory reads are created with it.
const { ACCOUNT, DASHBOARD } = vi.hoisted(() => ({
  ACCOUNT: ['account'] as const,
  DASHBOARD: ['administrator', 'dashboard'] as const,
}))

// The project's map, with one dependent: the kit's own `_query-keys.ts` only has `account`, which
// depends on nothing, and the subject here is that a named resource reaches its dependents too.
vi.mock('#/hooks/tanstack-query/_query-keys', async () => {
  const { KeyFamilies } = await import('./query-key-factory')

  return {
    keyFamilies: new KeyFamilies(
      { account: ACCOUNT, 'administrator.dashboard': DASHBOARD },
      { account: ['administrator.dashboard'], 'administrator.dashboard': [] },
    ),
  }
})

function wrapperOf(queryClient: QueryClient) {
  return function wrapper({
    children,
  }: {
    readonly children: React.ReactNode
  }): React.JSX.Element {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('ResourceInvalidation', () => {
  it('when a resource is named, it invalidates its family and its dependents, and no other', async () => {
    const queryClient = new QueryClient()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')

    await ResourceInvalidation.run(queryClient, TEST_RESOURCE)

    expect(spy.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ACCOUNT,
      DASHBOARD,
    ])
  })

  it('only resolves after all the refetches', async () => {
    const queryClient = new QueryClient()
    const resolvers: Array<() => void> = []
    vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(
      () => new Promise<void>((resolve) => resolvers.push(resolve)),
    )

    let done = false
    async function runAndMark(): Promise<void> {
      await ResourceInvalidation.run(queryClient, TEST_RESOURCE)
      done = true
    }
    const pending = runAndMark()

    await Promise.resolve()
    expect(done).toBe(false)

    for (const resolve of resolvers) resolve()
    await pending

    expect(done).toBe(true)
  })
})

describe('useInvalidate', () => {
  it('runs the invalidation on the provider client', async () => {
    const queryClient = new QueryClient()
    const spy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useInvalidate(), {
      wrapper: wrapperOf(queryClient),
    })
    await result.current(TEST_RESOURCE)

    expect(spy).toHaveBeenCalledTimes(2)
  })
})
