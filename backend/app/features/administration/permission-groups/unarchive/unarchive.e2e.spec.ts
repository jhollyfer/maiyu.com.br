import { test } from '@japa/runner'

import {
  AdministrationPermissionGroupResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
} from '@maiyu/shared'

import { body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION

test.group('administration/permission-groups > unarchive', (group) => {
  group.each.setup(() => resetDatabase())

  test('a restored group grants again to the members it kept', async ({
    client,
    assert,
  }) => {
    const manager = await PermissionFixtures.manager(client, [GROUPS_MANAGE])
    const member = await PermissionFixtures.manager(client, [GROUPS_MANAGE])
    await PermissionFixtures.archive(member.groupId)

    const before = await client
      .get('/administration/permissions')
      .cookies(member.session)
    const response = await client
      .patch(`/administration/permission-groups/${member.groupId}/unarchive`)
      .cookies(manager.session)
    const after = await client
      .get('/administration/permissions')
      .cookies(member.session)
    const again = await client
      .patch(`/administration/permission-groups/${member.groupId}/unarchive`)
      .cookies(manager.session)

    before.assertStatus(403)
    response.assertStatus(200)
    assert.isNull(
      body(response, AdministrationPermissionGroupResponse).deletedAt,
    )
    after.assertStatus(200)
    again.assertStatus(409)
    assert.equal(
      body(again, ErrorEnvelope).code,
      'PERMISSION_GROUP_NOT_ARCHIVED',
    )
  })

  test('a slug a live group took meanwhile is 409 and the group stays in the trash', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const old = await PermissionFixtures.group([], 'spec-reused')
    await PermissionFixtures.archive(old)
    await PermissionFixtures.group([], 'spec-reused')

    const response = await client
      .patch(`/administration/permission-groups/${old}/unarchive`)
      .cookies(session)

    response.assertStatus(409)
    assert.equal(
      body(response, ErrorEnvelope).code,
      'PERMISSION_GROUP_SLUG_TAKEN',
    )
    assert.isTrue((await PermissionFixtures.read(old))?.archived)
  })

  test('the session does not restore a group with a permission it does not hold', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const above = await PermissionFixtures.group([STORAGES_MANAGE])
    await PermissionFixtures.archive(above)

    const response = await client
      .patch(`/administration/permission-groups/${above}/unarchive`)
      .cookies(session)

    response.assertStatus(403)
    assert.equal(
      body(response, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_CEILING',
    )
    assert.isTrue((await PermissionFixtures.read(above))?.archived)
  })
})
