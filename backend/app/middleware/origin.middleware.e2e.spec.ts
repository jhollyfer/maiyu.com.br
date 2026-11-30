import { test } from '@japa/runner'

import { ErrorEnvelope } from '@maiyu/shared'

import { corsOrigins } from '#config/cors'
import OriginMiddleware from '#middleware/origin.middleware'
import { body } from '#tests/http-fixtures'
import { RouterFixtures } from '#tests/router-fixtures'

/** A write the router answers: the method and a URL that matches its pattern. */
type WriteRoute = { readonly method: string; readonly url: string }

/**
 * Every write of `router.toJSON()` (`RouterFixtures.routes()`), the kit's and the project's, as a request that matches it
 * (`_standards/backend.md` §4.10: no route is exempt from the origin check by name, the refresh
 * and the signed ones included). The barrier runs before the route parameters are read, so a
 * placeholder in each `:param` and `*` is enough to match.
 */
class WriteRoutes {
  /** Fills a segment the pattern leaves open; a fixed UUID satisfies a route matcher too. */
  static readonly PLACEHOLDER = '00000000-0000-4000-8000-000000000000'

  static all(): ReadonlyArray<WriteRoute> {
    return RouterFixtures.routes().flatMap((route) =>
      route.methods
        .filter((method) => !OriginMiddleware.SAFE_METHODS.has(method))
        .map((method) => ({ method, url: WriteRoutes.urlOf(route.pattern) })),
    )
  }

  /** `/users/:id/archive` → `/users/<uuid>/archive`; an optional (`:id?`) or wildcard segment too. */
  static urlOf(pattern: string): string {
    return pattern
      .split('/')
      .map((segment) => {
        if (segment.startsWith(':') || segment === '*')
          return WriteRoutes.PLACEHOLDER

        return segment
      })
      .join('/')
  }
}

/**
 * The CSRF barrier through the real kernel, one test per signal the middleware reads
 * (`origin.middleware.ts`). It has no visible effect on a legitimate request, so this
 * group is what stops it from vanishing unnoticed.
 *
 * `POST /authentication/refresh` is the write without session or body: past the barrier
 * it answers 401 for the missing cookie, so what is measured is only whether the
 * refusal is the origin's.
 */
test.group('middleware > origin (e2e)', () => {
  const ROUTE = '/authentication/refresh'
  const REFUSED = 'ORIGIN_NOT_ALLOWED'

  test('an allowlisted Origin passes', async ({ client, assert }) => {
    const [origin] = corsOrigins
    assert.isDefined(origin)

    const response = await client.post(ROUTE).header('origin', origin ?? '')

    assert.notEqual(body(response, ErrorEnvelope).code, REFUSED)
  })

  test('an Origin outside the allowlist is refused with 403', async ({
    client,
    assert,
  }) => {
    const response = await client
      .post(ROUTE)
      .header('origin', 'http://intruder.example')

    response.assertStatus(403)
    assert.equal(body(response, ErrorEnvelope).code, REFUSED)
  })

  test('without Origin, a cross-site Sec-Fetch-Site is refused', async ({
    client,
    assert,
  }) => {
    const response = await client
      .post(ROUTE)
      .header('sec-fetch-site', 'cross-site')

    response.assertStatus(403)
    assert.equal(body(response, ErrorEnvelope).code, REFUSED)
  })

  test('without Origin, a same-origin Sec-Fetch-Site passes', async ({
    client,
    assert,
  }) => {
    const response = await client
      .post(ROUTE)
      .header('sec-fetch-site', 'same-origin')

    assert.notEqual(body(response, ErrorEnvelope).code, REFUSED)
  })

  test('without Origin, a same-site Sec-Fetch-Site is refused: a sibling subdomain is not the app', async ({
    client,
    assert,
  }) => {
    const response = await client
      .post(ROUTE)
      .header('sec-fetch-site', 'same-site')

    response.assertStatus(403)
    assert.equal(body(response, ErrorEnvelope).code, REFUSED)
  })

  test('without Origin, Sec-Fetch-Site none (typed in the address bar) passes', async ({
    client,
    assert,
  }) => {
    const response = await client.post(ROUTE).header('sec-fetch-site', 'none')

    assert.notEqual(body(response, ErrorEnvelope).code, REFUSED)
  })

  test('PUT and DELETE go through the barrier too', async ({
    client,
    assert,
  }) => {
    const put = await client
      .put('/account/profile')
      .header('origin', 'http://intruder.example')
    const remove = await client
      .delete('/storages/00000000-0000-4000-8000-000000000000')
      .header('origin', 'http://intruder.example')

    put.assertStatus(403)
    remove.assertStatus(403)
    assert.equal(body(put, ErrorEnvelope).code, REFUSED)
    assert.equal(body(remove, ErrorEnvelope).code, REFUSED)
  })

  test('every write route of the router refuses an Origin outside the allowlist', async ({
    client,
    assert,
  }) => {
    const routes = WriteRoutes.all()
    const passed: Array<string> = []

    for (const { method, url } of routes) {
      const response = await client
        .request(url, method)
        .header('origin', 'http://intruder.example')
      const refused =
        response.status() === 403 &&
        body(response, ErrorEnvelope).code === REFUSED
      if (!refused) passed.push(`${method} ${url}`)
    }

    assert.isAbove(
      routes.length,
      0,
      'the router has no write: the net is blind',
    )
    assert.deepEqual(passed, [])
  }).timeout(60_000)

  test('a route pattern becomes a URL that matches it', ({ assert }) => {
    assert.equal(
      WriteRoutes.urlOf('/users/:id/archive'),
      `/users/${WriteRoutes.PLACEHOLDER}/archive`,
    )
    assert.equal(
      WriteRoutes.urlOf('/files/*'),
      `/files/${WriteRoutes.PLACEHOLDER}`,
    )
  })

  test('without Origin and Sec-Fetch-Site the write is refused', async ({
    client,
    assert,
  }) => {
    // Removes the origin `tests/bootstrap.ts` fills in: its hook runs first.
    const response = await client.post(ROUTE).setup((request) => {
      request.request.unset('origin')
    })

    response.assertStatus(403)
    assert.equal(body(response, ErrorEnvelope).code, REFUSED)
  })
})
