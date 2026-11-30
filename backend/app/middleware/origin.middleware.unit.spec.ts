import { IncomingMessage } from 'node:http'
import { Socket } from 'node:net'

import {
  HttpContextFactory,
  RequestFactory,
} from '@adonisjs/core/factories/http'
import { Route } from '@adonisjs/core/http'
import { Logger } from '@adonisjs/core/logger'
import app from '@adonisjs/core/services/app'
import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import { BASE_LOCALE } from '@maiyu/shared'

import { OriginConfig, corsOrigins } from '#config/cors'
import HTTPException from '#exceptions/http.exception'
import OriginMiddleware from '#middleware/origin.middleware'

/**
 * The first origin of `CORS_ORIGINS` in `.env.test`, as `tests/bootstrap.ts` reads it: a project
 * whose frontend is not on a fixed port does not fail this spec.
 */
const [ALLOWED] = corsOrigins
if (!ALLOWED) throw new Error('CORS_ORIGINS of .env.test lists no origin')

/** The webhook route of the signed-route cases, named as a project names it in `start/routes.ts`. */
const SIGNED = 'webhooks.provider.receive'

/** The log lines of the last `run`: the refusal writes its `origin_refused` event there. */
const LOGGED: Array<string> = []

type RunOptions = {
  /** The name of the matched route; without it, no route (as in the other cases). */
  readonly route?: string
  /** `CORS_PROJECT.signedRoutes` for this run. */
  readonly signedRoutes?: ReadonlyArray<string>
}

async function run(
  method: string,
  headers: Record<string, string>,
  options: RunOptions = {},
) {
  app.container.swap(
    OriginConfig,
    () => new OriginConfig(options.signedRoutes ?? []),
  )
  const middleware = await app.container.make(OriginMiddleware)
  app.container.restore(OriginConfig)
  const req = new IncomingMessage(new Socket())
  req.headers = headers
  const request = new RequestFactory().merge({ method, req }).create()
  const context = new HttpContextFactory().merge({ request }).create()
  context.i18n = i18nManager.locale(BASE_LOCALE)
  LOGGED.length = 0
  context.logger = new Logger({
    enabled: true,
    name: 'origin-spec',
    level: 'info',
    destination: {
      write: (line: string) => {
        LOGGED.push(line)
      },
    },
  })
  if (options.route !== undefined)
    context.route = new Route(app, [], {
      pattern: '/webhooks/provider',
      methods: [method],
      handler: () => undefined,
      globalMatchers: {},
    })
      .as(options.route)
      .toJSON()

  let reached = false
  const next = async () => {
    reached = true
  }

  try {
    await middleware.handle(context, next)
  } catch (error) {
    if (error instanceof HTTPException)
      return { reached, status: error.status, code: error.code }
    throw error
  }

  return { reached, status: 200, code: null }
}

test.group('middleware > origin (CSRF, unit)', () => {
  test('GET passes without Origin', async ({ assert }) => {
    const result = await run('GET', {})

    assert.isTrue(result.reached)
  })

  test('a write with an allowlist Origin passes, whatever the Content-Type', async ({
    assert,
  }) => {
    const result = await run('POST', {
      origin: ALLOWED,
      'content-type': 'text/plain',
    })

    assert.isTrue(result.reached)
  })

  test('a write with an Origin outside the allowlist is 403 ORIGIN_NOT_ALLOWED', async ({
    assert,
  }) => {
    const result = await run('POST', {
      origin: 'http://intruso.example',
      'content-type': 'application/json',
    })

    assert.isFalse(result.reached)
    assert.equal(result.status, 403)
    assert.equal(result.code, 'ORIGIN_NOT_ALLOWED')
  })

  test('a refused write is one origin_refused line, with the reason and the origin', async ({
    assert,
  }) => {
    await run('POST', { origin: 'http://intruso.example' })

    assert.lengthOf(LOGGED, 1)
    assert.include(LOGGED[0], '[security > origin_refused]')
    assert.include(LOGGED[0], '"reason":"origin_not_listed"')
    assert.include(LOGGED[0], 'http://intruso.example')
  })

  test('a write that passes writes no security line', async ({ assert }) => {
    await run('POST', { origin: ALLOWED })

    assert.lengthOf(LOGGED, 0)
  })

  test('text/plain from another site is refused', async ({ assert }) => {
    const result = await run('POST', {
      origin: 'http://intruso.example',
      'content-type': 'text/plain',
    })

    assert.equal(result.code, 'ORIGIN_NOT_ALLOWED')
  })

  test('without Origin, Sec-Fetch-Site same-origin passes', async ({
    assert,
  }) => {
    const result = await run('DELETE', { 'sec-fetch-site': 'same-origin' })

    assert.isTrue(result.reached)
  })

  test('without Origin, a cross-site Sec-Fetch-Site is refused', async ({
    assert,
  }) => {
    const result = await run('POST', { 'sec-fetch-site': 'cross-site' })

    assert.equal(result.code, 'ORIGIN_NOT_ALLOWED')
  })

  test('without Origin, Sec-Fetch-Site none passes', async ({ assert }) => {
    const result = await run('POST', { 'sec-fetch-site': 'none' })

    assert.isTrue(result.reached)
  })

  test('without Origin, a same-site Sec-Fetch-Site is refused', async ({
    assert,
  }) => {
    const result = await run('PATCH', { 'sec-fetch-site': 'same-site' })

    assert.isFalse(result.reached)
    assert.equal(result.code, 'ORIGIN_NOT_ALLOWED')
  })

  test('an allowlisted Origin passes whatever Sec-Fetch-Site says', async ({
    assert,
  }) => {
    const result = await run('DELETE', {
      origin: ALLOWED,
      'sec-fetch-site': 'cross-site',
    })

    assert.isTrue(result.reached)
  })

  test('a write without Origin and without Sec-Fetch-Site is refused', async ({
    assert,
  }) => {
    const result = await run('PUT', {})

    assert.isFalse(result.reached)
    assert.equal(result.code, 'ORIGIN_NOT_ALLOWED')
  })

  test('a signed route without any browser trace passes (webhook, CORS_PROJECT.signedRoutes)', async ({
    assert,
  }) => {
    const result = await run(
      'POST',
      { 'content-type': 'application/json' },
      { route: SIGNED, signedRoutes: [SIGNED] },
    )

    assert.isTrue(result.reached)
  })

  test('a signed route with an Origin, a cookie or Authorization goes through the barrier', async ({
    assert,
  }) => {
    const traces: ReadonlyArray<Record<string, string>> = [
      { origin: 'http://intruso.example' },
      { 'sec-fetch-site': 'cross-site' },
      { cookie: 'adonis-session=x' },
      { authorization: 'Bearer x' },
    ]
    for (const headers of traces) {
      const result = await run('POST', headers, {
        route: SIGNED,
        signedRoutes: [SIGNED],
      })

      assert.equal(result.code, 'ORIGIN_NOT_ALLOWED', JSON.stringify(headers))
    }
  })

  test('a route outside signedRoutes without any header is still refused', async ({
    assert,
  }) => {
    const result = await run(
      'POST',
      {},
      { route: 'orders.store', signedRoutes: [SIGNED] },
    )

    assert.equal(result.code, 'ORIGIN_NOT_ALLOWED')
  })
})
