import { test } from '@japa/runner'

import {
  AdministrationPermissionsResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
  PERMISSIONS,
} from '@maiyu/shared'

import {
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE } = KIT_PERMISSION

test.group('administration/permissions > list', (group) => {
  group.each.setup(() => resetDatabase())

  test('the whole catalog in areas, with grantable only for what the session holds', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])

    const response = await client
      .get('/administration/permissions')
      .cookies(session)

    response.assertStatus(200)
    const items = body(
      response,
      AdministrationPermissionsResponse,
    ).areas.flatMap((area) => area.permissions)
    assert.sameMembers(
      items.map((item) => item.slug),
      PERMISSIONS,
    )
    assert.deepEqual(
      items.filter((item) => item.grantable).map((item) => item.slug),
      [GROUPS_MANAGE],
    )
  })

  test('the platform owner may grant everything', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)

    const response = await client
      .get('/administration/permissions')
      .cookies(session)

    assert.isTrue(
      body(response, AdministrationPermissionsResponse)
        .areas.flatMap((area) => area.permissions)
        .every((item) => item.grantable),
    )
  })

  test('without a session is 401, and without GROUPS_MANAGE is 403', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [USERS_MANAGE])

    const anonymous = await client.get('/administration/permissions')
    const refused = await client
      .get('/administration/permissions')
      .cookies(session)

    anonymous.assertStatus(401)
    refused.assertStatus(403)
    assert.equal(body(refused, ErrorEnvelope).code, 'ACCESS_DENIED')
  })
})
