import {
  MutationObserver,
  environmentManager,
  onlineManager,
} from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { HTTPError, HTTPErrorCode, HTTPStatus } from './http'
import { getContext, shouldRetryQuery } from './query-context'

afterEach(() => {
  onlineManager.setOnline(true)
  environmentManager.setIsServer(() => typeof window === 'undefined')
})

function httpError(status: number): HTTPError {
  return new HTTPError({ status, code: 'X', message: 'erro' })
}

describe('shouldRetryQuery', () => {
  it('does not retry a client error', () => {
    for (const status of [400, 401, 403, 404, 409, 422]) {
      expect(shouldRetryQuery(0, httpError(status), false)).toBe(false)
    }
    expect(
      shouldRetryQuery(
        0,
        new HTTPError({
          message: 'x',
          status: HTTPStatus.FORBIDDEN,
          code: HTTPErrorCode.ACCESS_DENIED,
        }),
        false,
      ),
    ).toBe(false)
  })

  it('retries a server and network error up to three times', () => {
    for (const status of [0, 500, 502, 503]) {
      expect(shouldRetryQuery(0, httpError(status), false)).toBe(true)
      expect(shouldRetryQuery(2, httpError(status), false)).toBe(true)
      expect(shouldRetryQuery(3, httpError(status), false)).toBe(false)
    }
  })

  it('retries an error that did not come from request', () => {
    expect(shouldRetryQuery(0, new TypeError('falhou'), false)).toBe(true)
    expect(shouldRetryQuery(3, new TypeError('falhou'), false)).toBe(false)
  })

  /** The library default on the server is 0; the predicate must not undo it (DECISIONS.md #895). */
  it('never retries on the SSR server, not even a 5xx', () => {
    expect(shouldRetryQuery(0, httpError(500), true)).toBe(false)
    expect(shouldRetryQuery(0, new TypeError('falhou'), true)).toBe(false)
  })

  it('reads the environment from the library when no third argument is given', () => {
    environmentManager.setIsServer(() => true)
    expect(shouldRetryQuery(0, httpError(500))).toBe(false)

    environmentManager.setIsServer(() => false)
    expect(shouldRetryQuery(0, httpError(500))).toBe(true)
  })

  it('is the default retry of the queries', () => {
    const { queryClient } = getContext()

    expect(queryClient.getDefaultOptions().queries?.retry).toBe(
      shouldRetryQuery,
    )
  })
})

/**
 * A mutation offline must fail at once. With the default `networkMode: 'online'` it stays `paused` and
 * runs by itself when the connection returns, a write nobody is waiting for anymore (DECISIONS.md #851).
 */
describe('mutations offline', () => {
  it('runs the mutation right away and fails with the error the form shows', async () => {
    const { queryClient } = getContext()
    const mutationFn = vi.fn(() =>
      Promise.reject(
        new HTTPError({
          message: 'sem rede',
          status: HTTPStatus.NETWORK,
          code: HTTPErrorCode.NETWORK_ERROR,
        }),
      ),
    )
    onlineManager.setOnline(false)

    const observer = new MutationObserver(queryClient, { mutationFn })

    await expect(observer.mutate()).rejects.toMatchObject({
      code: HTTPErrorCode.NETWORK_ERROR,
    })
    expect(mutationFn).toHaveBeenCalledTimes(1)
    expect(observer.getCurrentResult().isPaused).toBe(false)
    expect(observer.getCurrentResult().status).toBe('error')
  })

  it('a query still pauses without a connection: reads wait, writes do not', () => {
    const { queryClient } = getContext()

    expect(queryClient.getDefaultOptions().queries?.networkMode).toBeUndefined()
    expect(queryClient.getDefaultOptions().mutations?.networkMode).toBe(
      'always',
    )
  })
})

/**
 * `getContext` is isomorphic (`_standards/frontend.md` §3.1): this file runs without jsdom, so the
 * `createIsomorphicFn` of `vitest.setup.ts` takes the server branch. The browser branch is
 * `query-context.browser.test.ts`.
 */
describe('getContext on the server', () => {
  it('creates a new client per call, so no visitor reads the cache of another', () => {
    expect(getContext().queryClient).not.toBe(getContext().queryClient)
  })
})
