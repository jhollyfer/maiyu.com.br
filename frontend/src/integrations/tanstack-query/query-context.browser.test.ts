// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'

import { getContext } from './query-context'

/**
 * The browser branch of `getContext` (`vitest.setup.ts` picks it when there is a `window`): one tab,
 * one cache, kept when the router is created again (_doc-lib/tanstack-start.md#guide/tanstack-query,
 * https://raw.githubusercontent.com/TanStack/router/main/docs/start/framework/react/guide/tanstack-query.md).
 */
describe('getContext in the browser', () => {
  it('returns the same client on every call', () => {
    expect(getContext().queryClient).toBe(getContext().queryClient)
  })
})
