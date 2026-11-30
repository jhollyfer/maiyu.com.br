import router from '@adonisjs/core/services/router'
import { test } from '@japa/runner'

import { ErrorEnvelope, KIT_PERMISSION } from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import { middleware } from '#start/kernel'
import { authenticate, body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'
import { loginOf } from '#tests/users-fixtures'

const ROUTE = '/__test/can'

/** A route that only exists for this spec, behind the permission the way a project's group is. */
router
  .get(ROUTE, () => ({ ok: true }))
  .use([middleware.auth(), middleware.can(KIT_PERMISSION.USERS_MANAGE)])

/**
 * `can()` through the real kernel and the real Postgres (DECISIONS.md #1050): the permission is the
 * union of the account's live groups, read by `auth()` on every request, so a change of groups holds
 * on the next request with the same session.
 */
test.group('middleware > can (e2e)', (group) => {
  group.each.setup(() => resetDatabase())

  async function signedIn(client: Parameters<typeof authenticate>[0]) {
    const user = await UserFactory.create()
    const session = await authenticate(client, loginOf(user), FACTORY_PASSWORD)

    return { user, session }
  }

  test('without a session is 401', async ({ client, assert }) => {
    const response = await client.get(ROUTE)

    response.assertStatus(401)
    assert.equal(body(response, ErrorEnvelope).code, 'AUTHENTICATION_REQUIRED')
  })

  test('an account whose groups lack the permission is 403', async ({
    client,
    assert,
  }) => {
    const { user, session } = await signedIn(client)
    await PermissionFixtures.join(
      user.id,
      await PermissionFixtures.group([KIT_PERMISSION.GROUPS_MANAGE]),
    )

    const response = await client.get(ROUTE).cookies(session)

    response.assertStatus(403)
    assert.equal(body(response, ErrorEnvelope).code, 'ACCESS_DENIED')
  })

  test('an account in a group with the permission is 200', async ({
    client,
  }) => {
    const { user, session } = await signedIn(client)
    await PermissionFixtures.join(
      user.id,
      await PermissionFixtures.group([KIT_PERMISSION.USERS_MANAGE]),
    )

    const response = await client.get(ROUTE).cookies(session)

    response.assertStatus(200)
  })

  test('the permission comes from any of the groups: the union', async ({
    client,
  }) => {
    const { user, session } = await signedIn(client)
    await PermissionFixtures.join(user.id, await PermissionFixtures.group([]))
    await PermissionFixtures.join(
      user.id,
      await PermissionFixtures.group([KIT_PERMISSION.USERS_MANAGE]),
    )

    const response = await client.get(ROUTE).cookies(session)

    response.assertStatus(200)
  })

  test('a change of groups holds on the next request, with the same session', async ({
    client,
  }) => {
    const { user, session } = await signedIn(client)
    const managers = await PermissionFixtures.group([
      KIT_PERMISSION.USERS_MANAGE,
    ])
    ;(await client.get(ROUTE).cookies(session)).assertStatus(403)

    await PermissionFixtures.join(user.id, managers)
    ;(await client.get(ROUTE).cookies(session)).assertStatus(200)

    await PermissionFixtures.leave(user.id, managers)
    ;(await client.get(ROUTE).cookies(session)).assertStatus(403)
  })

  test('an archived group grants nothing from the next request on', async ({
    client,
  }) => {
    const { user, session } = await signedIn(client)
    const managers = await PermissionFixtures.group([
      KIT_PERMISSION.USERS_MANAGE,
    ])
    await PermissionFixtures.join(user.id, managers)
    ;(await client.get(ROUTE).cookies(session)).assertStatus(200)

    await PermissionFixtures.archive(managers)

    ;(await client.get(ROUTE).cookies(session)).assertStatus(403)
  })

  test('the platform owner holds the whole catalog, with no group', async ({
    client,
  }) => {
    const owner = await UserFactory.apply('platformOwner').create()
    const session = await authenticate(client, loginOf(owner), FACTORY_PASSWORD)

    const response = await client.get(ROUTE).cookies(session)

    response.assertStatus(200)
  })
})
