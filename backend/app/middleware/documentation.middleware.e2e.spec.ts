import { test } from '@japa/runner'

import { ErrorEnvelope } from '@maiyu/shared'

import { SESSION_TOKEN } from '#config/session-token'
import {
  authenticateAsAdministrator,
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
} from '#tests/http-fixtures'

/** The two routes the middleware guards (`start/routes.ts`). */
const GUARDED_ROUTES = ['/openapi.json', '/documentation'] as const

/**
 * The API reference barrier: the route vanishes for whoever is not the platform owner. 404 and not
 * 401 or 403, because refusing would confirm the route exists. What each route's own spec asserts is
 * the body; here is the middleware decision (from adacaibs `documentation.middleware.e2e.spec.ts`,
 * with the kit's rule: only `PLATFORM_ROLE.OWNER` reads it).
 */
test.group('documentation middleware', (group) => {
  group.each.setup(() => resetDatabase())

  for (const route of GUARDED_ROUTES) {
    test(`without a session, ${route} answers 404 RESOURCE_NOT_FOUND`, async ({
      client,
      assert,
    }) => {
      const response = await client.get(route)

      response.assertStatus(404)
      assert.equal(body(response, ErrorEnvelope).code, 'RESOURCE_NOT_FOUND')
    })

    test(`with a token nobody issued, ${route} answers 404 and not 401`, async ({
      client,
    }) => {
      const response = await client
        .get(route)
        .cookie(SESSION_TOKEN.ACCESS, 'token-nobody-issued')

      response.assertStatus(404)
    })

    test(`with a tenant administrator, ${route} answers 404`, async ({
      client,
    }) => {
      const session = await authenticateAsAdministrator(client)

      const response = await client.get(route).cookies(session)

      response.assertStatus(404)
    })

    test(`with the platform owner, ${route} is served`, async ({ client }) => {
      const session = await authenticateAsPlatformOwner(client)

      const response = await client.get(route).cookies(session)

      response.assertStatus(200)
    })
  }
})
