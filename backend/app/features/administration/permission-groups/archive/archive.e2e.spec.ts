import { test } from '@japa/runner'

import {
  AdministrationPermissionGroupResponse,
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

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION

test.group('administration/permission-groups > archive', (group) => {
  group.each.setup(() => resetDatabase())

  test('an archived group stops granting at the next request and keeps its members', async ({
    client,
    assert,
  }) => {
    const manager = await PermissionFixtures.manager(client, [GROUPS_MANAGE])
    const member = await PermissionFixtures.manager(client, [GROUPS_MANAGE])

    const response = await client
      .patch(`/administration/permission-groups/${member.groupId}/archive`)
      .cookies(manager.session)
    const after = await client
      .get('/administration/permissions')
      .cookies(member.session)
    const again = await client
      .patch(`/administration/permission-groups/${member.groupId}/archive`)
      .cookies(manager.session)

    response.assertStatus(200)
    assert.isNotNull(
      body(response, AdministrationPermissionGroupResponse).deletedAt,
    )
    after.assertStatus(403)
    assert.deepEqual(await PermissionFixtures.membershipsOf(member.userId), [
      member.groupId,
    ])
    again.assertStatus(409)
    assert.equal(
      body(again, ErrorEnvelope).code,
      'PERMISSION_GROUP_ALREADY_ARCHIVED',
    )
  })

  test('two archives at once of the two groups that give the management: one is refused', async ({
    client,
    assert,
  }) => {
    const management = [GROUPS_MANAGE, USERS_MANAGE]
    const { session, userId } = await PermissionFixtures.manager(
      client,
      management,
    )

    for (let round = 0; round < PermissionFixtures.RACE_ROUNDS; round += 1) {
      const [groupId, twinId] = await PermissionFixtures.twoGroupsOf(
        userId,
        management,
      )

      const responses = await Promise.all(
        [groupId, twinId].map((id) =>
          client
            .patch(`/administration/permission-groups/${id}/archive`)
            .cookies(session),
        ),
      )

      assert.deepEqual(
        responses.map((response) => response.status()).toSorted(),
        [200, 403],
      )
      assert.deepEqual(await PermissionFixtures.capabilityOf(userId), [
        GROUPS_MANAGE,
        USERS_MANAGE,
      ])
    }
  }).timeout(60_000)

  test('a system group is never archived, not even by the platform owner', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const system = await PermissionFixtures.system(PERMISSIONS, 'spec-seed')

    const response = await client
      .patch(`/administration/permission-groups/${system}/archive`)
      .cookies(session)

    response.assertStatus(403)
    assert.equal(
      body(response, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_SYSTEM',
    )
    assert.isFalse((await PermissionFixtures.read(system))?.archived)
  })

  test('the session archives neither a group above it nor the one that gives it the management', async ({
    client,
    assert,
  }) => {
    const { session, groupId } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
      USERS_MANAGE,
    ])
    const above = await PermissionFixtures.group([STORAGES_MANAGE])

    const ceiling = await client
      .patch(`/administration/permission-groups/${above}/archive`)
      .cookies(session)
    const selfLock = await client
      .patch(`/administration/permission-groups/${groupId}/archive`)
      .cookies(session)

    ceiling.assertStatus(403)
    assert.equal(
      body(ceiling, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_CEILING',
    )
    selfLock.assertStatus(403)
    assert.equal(
      body(selfLock, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
    )
    assert.isFalse((await PermissionFixtures.read(above))?.archived)
    assert.isFalse((await PermissionFixtures.read(groupId))?.archived)
  })
})
