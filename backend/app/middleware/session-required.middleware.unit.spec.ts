import { HttpContextFactory } from '@adonisjs/core/factories/http'
import { Route } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import { BASE_LOCALE } from '@maiyu/shared'

import HTTPException from '#exceptions/http.exception'
import SessionRequiredMiddleware from '#middleware/session-required.middleware'
import { middleware } from '#start/kernel'
import { RouterFixtures } from '#tests/router-fixtures'

type Chain = Parameters<Route['use']>[0]

type Outcome = {
  readonly reached: boolean
  readonly status: number
  readonly code: string | null
}

/** The guard run over one matched route, with no HTTP server. */
class Guard {
  /** A matched route with `chain` on it, as the router hands it to the middleware. */
  static routeWith(chain: Chain) {
    return new Route(app, [], {
      pattern: '/reports',
      methods: ['GET'],
      handler: () => undefined,
      globalMatchers: {},
    })
      .use(chain)
      .toJSON()
  }

  static async run(chain: Chain): Promise<Outcome> {
    const context = new HttpContextFactory().create()
    context.i18n = i18nManager.locale(BASE_LOCALE)
    context.route = Guard.routeWith(chain)

    let reached = false
    const next = async () => {
      reached = true
    }

    try {
      await new SessionRequiredMiddleware().handle(context, next)
    } catch (error) {
      if (error instanceof HTTPException)
        return { reached, status: error.status, code: error.code }
      throw error
    }

    return { reached, status: 200, code: null }
  }

  /** `METHOD /pattern` of every registered route, with the doors its chain names. */
  static registered() {
    return RouterFixtures.routes().map((route) => ({
      route: `${route.methods.join('|')} ${route.pattern}`,
      doors: SessionRequiredMiddleware.doorsOf(route),
    }))
  }
}

test.group('middleware > session required (unit)', () => {
  test('a route with no door on its chain is 401 AUTHENTICATION_REQUIRED and does not go on', async ({
    assert,
  }) => {
    const result = await Guard.run([])

    assert.isFalse(result.reached)
    assert.equal(result.status, 401)
    assert.equal(result.code, 'AUTHENTICATION_REQUIRED')
  })

  test('a role alone is not a door: without auth() the route is 401', async ({
    assert,
  }) => {
    const result = await Guard.run([middleware.platform()])

    assert.isFalse(result.reached)
    assert.equal(result.status, 401)
  })

  test('a limiter or any other closure is not a door', async ({ assert }) => {
    const result = await Guard.run([
      async (_context, next) => {
        await next()
      },
    ])

    assert.isFalse(result.reached)
    assert.equal(result.status, 401)
  })

  test('auth(), silentAuth(), public() and documentation() each let the route go on', async ({
    assert,
  }) => {
    const chains: ReadonlyArray<Chain> = [
      [middleware.auth()],
      [middleware.silentAuth()],
      [middleware.public()],
      [middleware.documentation()],
      [middleware.auth(), middleware.platform()],
    ]

    for (const chain of chains) assert.isTrue((await Guard.run(chain)).reached)
  })

  test('every registered route names its door: none is left to the 401', ({
    assert,
  }) => {
    const routes = Guard.registered()

    assert.isAbove(
      routes.length,
      0,
      'the router has no route: the net is blind',
    )
    assert.deepEqual(
      routes
        .filter(({ doors }) => doors.length === 0)
        .map(({ route }) => route),
      [],
    )
  })

  test('no route is public and behind a session at once', ({ assert }) => {
    const contradictions = Guard.registered()
      .filter(({ doors }) => doors.includes('public'))
      .filter(({ doors }) => doors.some((door) => door !== 'public'))
      .map(({ route, doors }) => `${route}: ${doors.join(', ')}`)

    assert.deepEqual(contradictions, [])
  })
})
