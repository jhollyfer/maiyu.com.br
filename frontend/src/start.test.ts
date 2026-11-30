import { describe, expect, it, vi } from 'vitest'

import { startInstance } from '#/start'

vi.mock('#/integrations/tanstack-query/http.server', () => ({
  runInRequestScope: (next: () => unknown) => next(),
}))

const ORIGIN = 'https://app.example.com'

type HandlerType = 'router' | 'serverFn'

type Outcome = 'blocked' | 'passed'

/**
 * `next` throws a sentinel, so the test sees whether the middleware let the
 * request continue (`passed`) or answered by itself with a response (`blocked`).
 */
async function run(
  handlerType: HandlerType,
  headers: Record<string, string>,
): Promise<Outcome> {
  const options = await startInstance.getOptions()
  const csrf = options.requestMiddleware?.[0]
  const request = new Request(`${ORIGIN}/_serverFn/x`, {
    method: 'POST',
    headers,
  })
  const next = vi.fn((): never => {
    throw new Error('next called')
  })
  try {
    const result = await csrf?.options.server?.({
      request,
      next,
      handlerType,
      pathname: '/_serverFn/x',
      context: undefined,
    })
    expect(result).toBeInstanceOf(Response)
    return 'blocked'
  } catch (error) {
    expect(error).toEqual(new Error('next called'))
    return 'passed'
  }
}

describe('start CSRF middleware', () => {
  it('rejects a server function called from another origin', async () => {
    expect(await run('serverFn', { Origin: 'https://evil.example.com' })).toBe(
      'blocked',
    )
  })

  it('rejects a cross-site Sec-Fetch-Site', async () => {
    expect(await run('serverFn', { 'Sec-Fetch-Site': 'cross-site' })).toBe(
      'blocked',
    )
  })

  it('lets a same-origin server function through', async () => {
    expect(await run('serverFn', { Origin: ORIGIN })).toBe('passed')
  })

  it('does not validate other handler types', async () => {
    expect(await run('router', { Origin: 'https://evil.example.com' })).toBe(
      'passed',
    )
  })
})
