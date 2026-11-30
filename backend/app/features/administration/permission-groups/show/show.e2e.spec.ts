import { randomUUID } from 'node:crypto'

import { test } from '@japa/runner'

import {
  AdministrationPermissionGroupResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
} from '@maiyu/shared'

import { body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE } = KIT_PERMISSION

test.group('administration/permission-groups > show', (group) => {
  group.each.setup(() => resetDatabase())

  test('a group opens with its permissions, live or in the trash', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const archived = await PermissionFixtures.group(
      [USERS_MANAGE, GROUPS_MANAGE],
      'spec-shown',
    )
    await PermissionFixtures.archive(archived)

    const response = await client
      .get(`/administration/permission-groups/${archived}`)
      .cookies(session)

    response.assertStatus(200)
    const shown = body(response, AdministrationPermissionGroupResponse)
    assert.equal(shown.slug, 'spec-shown')
    assert.deepEqual(shown.permissions, [GROUPS_MANAGE, USERS_MANAGE])
    assert.isNotNull(shown.deletedAt)
  })

  test('an id of no group is 404, a malformed one is 422, and without the permission is 403', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const other = await PermissionFixtures.manager(client, [USERS_MANAGE])

    const missing = await client
      .get(`/administration/permission-groups/${randomUUID()}`)
      .cookies(session)
    const malformed = await client
      .get('/administration/permission-groups/not-a-uuid')
      .cookies(session)
    const refused = await client
      .get(`/administration/permission-groups/${other.groupId}`)
      .cookies(other.session)

    missing.assertStatus(404)
    assert.equal(
      body(missing, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
    )
    malformed.assertStatus(422)
    refused.assertStatus(403)
  })
})
