import { test } from '@japa/runner'

import { SESSION_TOKEN } from '#config/session-token'
import {
  authenticateAsPlatformOwner,
  resetDatabase,
} from '#tests/http-fixtures'

/** A route anyone may call, so a refusal there would take the site down for a stale cookie. */
const PUBLIC = '/health-check'

/**
 * A route that only opens for whoever the global `silent-auth` identified: the API reference
 * reads `ctx.auth.user` and answers 404 without one (`documentation.middleware.ts`).
 */
const NEEDS_IDENTITY = '/openapi.json'

/**
 * `SilentAuthMiddleware` runs on every route and only tries to identify the caller: it never
 * refuses (_doc-lib/adonisjs.md#guides/auth/session-guard,
 * https://docs.adonisjs.com/guides/auth/session-guard, "Silent authentication"). From adacaibs
 * `silent-auth.middleware.e2e.spec.ts`, on the routes the kit itself brings.
 */
test.group('silent-auth middleware', (group) => {
  group.each.setup(() => resetDatabase())

  test('without a cookie, a public route still answers 200', async ({
    client,
  }) => {
    const response = await client.get(PUBLIC)

    response.assertStatus(200)
  })

  test('with a token nobody issued, a public route still answers 200', async ({
    client,
  }) => {
    const response = await client
      .get(PUBLIC)
      .cookie(SESSION_TOKEN.ACCESS, 'token-nobody-issued')

    response.assertStatus(200)
  })

  test('a valid session is identified for the routes that read it', async ({
    client,
  }) => {
    const session = await authenticateAsPlatformOwner(client)

    const response = await client.get(NEEDS_IDENTITY).cookies(session)

    response.assertStatus(200)
  })

  test('the refresh token sent as the access cookie identifies nobody, and refuses nothing', async ({
    client,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const refresh = session[SESSION_TOKEN.REFRESH] ?? ''

    const identified = await client
      .get(NEEDS_IDENTITY)
      .cookie(SESSION_TOKEN.ACCESS, refresh)
    const open = await client.get(PUBLIC).cookie(SESSION_TOKEN.ACCESS, refresh)

    identified.assertStatus(404)
    open.assertStatus(200)
  })
})
