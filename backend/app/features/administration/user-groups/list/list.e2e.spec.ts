import { randomUUID } from 'node:crypto'

import { test } from '@japa/runner'

import {
  AdministrationUserGroupsResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
} from '@maiyu/shared'

import { UserFactory } from '#database/factories/user.factory'
import { body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE } = KIT_PERMISSION

test.group('administration/user-groups > list', (group) => {
  group.each.setup(() => resetDatabase())

  test('who holds USERS_MANAGE reads the live groups of an account', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [USERS_MANAGE])
    const account = await UserFactory.create()
    const live = await PermissionFixtures.group([GROUPS_MANAGE], 'spec-live')
    const paused = await PermissionFixtures.group([], 'spec-paused')
    await PermissionFixtures.join(account.id, live)
    await PermissionFixtures.join(account.id, paused)
    await PermissionFixtures.archive(paused)

    const response = await client
      .get(`/administration/users/${account.id}/groups`)
      .cookies(session)

    response.assertStatus(200)
    const { groups } = body(response, AdministrationUserGroupsResponse)
    assert.lengthOf(groups, 1)
    assert.deepInclude(groups[0], {
      id: live,
      slug: 'spec-live',
      system: false,
    })
    assert.notProperty(groups[0], 'permissions')
  })

  test('an id of no account is 404; without a session 401; without USERS_MANAGE 403', async ({
    client,
    assert,
  }) => {
    const manager = await PermissionFixtures.manager(client, [USERS_MANAGE])
    const other = await PermissionFixtures.manager(client, [GROUPS_MANAGE])

    const missing = await client
      .get(`/administration/users/${randomUUID()}/groups`)
      .cookies(manager.session)
    const anonymous = await client.get(
      `/administration/users/${manager.userId}/groups`,
    )
    const refused = await client
      .get(`/administration/users/${manager.userId}/groups`)
      .cookies(other.session)

    missing.assertStatus(404)
    assert.equal(
      body(missing, ErrorEnvelope).code,
      'ADMINISTRATION_USER_NOT_FOUND',
    )
    anonymous.assertStatus(401)
    refused.assertStatus(403)
  })
})
