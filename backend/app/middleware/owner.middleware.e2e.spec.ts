import router from '@adonisjs/core/services/router'
import { test } from '@japa/runner'

import { ErrorEnvelope, PERMISSIONS } from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import { middleware } from '#start/kernel'
import { authenticate, body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'
import { loginOf } from '#tests/users-fixtures'

const ROUTE = '/__test/owner'

/** A route that only exists for this spec: what only the platform owner reaches. */
router
  .get(ROUTE, () => ({ ok: true }))
  .use([middleware.auth(), middleware.owner()])

/**
 * `owner()` through the real kernel (DECISIONS.md #1050): the platform owner passes, and a group
 * with every permission of the catalog does not make anyone the owner.
 */
test.group('middleware > owner (e2e)', (group) => {
  group.each.setup(() => resetDatabase())

  test('without a session is 401', async ({ client }) => {
    const response = await client.get(ROUTE)

    response.assertStatus(401)
  })

  test('an account in a group with every permission is 403', async ({
    client,
    assert,
  }) => {
    const user = await UserFactory.create()
    await PermissionFixtures.join(
      user.id,
      await PermissionFixtures.group(PERMISSIONS),
    )
    const session = await authenticate(client, loginOf(user), FACTORY_PASSWORD)

    const response = await client.get(ROUTE).cookies(session)

    response.assertStatus(403)
    assert.equal(body(response, ErrorEnvelope).code, 'ACCESS_DENIED')
  })

  test('the platform owner is 200', async ({ client }) => {
    const owner = await UserFactory.apply('platformOwner').create()
    const session = await authenticate(client, loginOf(owner), FACTORY_PASSWORD)

    const response = await client.get(ROUTE).cookies(session)

    response.assertStatus(200)
  })
})
