import { randomUUID } from 'node:crypto'

import { test } from '@japa/runner'

import {
  AdministrationUserGroupsResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
  USER_GROUPS_MAX,
} from '@maiyu/shared'

import { body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION

function route(userId: string): string {
  return `/administration/users/${userId}/groups`
}

test.group('administration/user-groups > save', (group) => {
  group.each.setup(() => resetDatabase())

  test('the set replaces the account`s groups and holds at its next request, with the same session', async ({
    client,
    assert,
  }) => {
    const manager = await PermissionFixtures.manager(client, [
      USERS_MANAGE,
      GROUPS_MANAGE,
    ])
    const target = await PermissionFixtures.manager(client, [])
    const granting = await PermissionFixtures.group([GROUPS_MANAGE])

    const before = await client
      .get('/administration/permissions')
      .cookies(target.session)
    const response = await client
      .put(route(target.userId))
      .cookies(manager.session)
      .json({ groupIds: [granting, granting] })
    const after = await client
      .get('/administration/permissions')
      .cookies(target.session)
    const cleared = await client
      .put(route(target.userId))
      .cookies(manager.session)
      .json({ groupIds: [] })

    before.assertStatus(403)
    response.assertStatus(200)
    assert.deepEqual(
      body(response, AdministrationUserGroupsResponse).groups.map(
        (item) => item.id,
      ),
      [granting],
    )
    after.assertStatus(200)
    cleared.assertStatus(200)
    assert.deepEqual(await PermissionFixtures.membershipsOf(target.userId), [])
  })

  test('the grant ceiling: the session neither gives nor takes a group above what it holds', async ({
    client,
    assert,
  }) => {
    const manager = await PermissionFixtures.manager(client, [USERS_MANAGE])
    const target = await PermissionFixtures.manager(client, [STORAGES_MANAGE])
    const fresh = await PermissionFixtures.manager(client, [])
    const above = await PermissionFixtures.group([GROUPS_MANAGE])

    const give = await client
      .put(route(fresh.userId))
      .cookies(manager.session)
      .json({ groupIds: [fresh.groupId, above] })
    const take = await client
      .put(route(target.userId))
      .cookies(manager.session)
      .json({ groupIds: [] })
    const keep = await client
      .put(route(target.userId))
      .cookies(manager.session)
      .json({ groupIds: [target.groupId, fresh.groupId] })

    for (const response of [give, take]) {
      response.assertStatus(403)
      assert.equal(
        body(response, ErrorEnvelope).code,
        'ADMINISTRATION_PERMISSION_GROUP_CEILING',
      )
    }
    assert.deepEqual(await PermissionFixtures.membershipsOf(fresh.userId), [
      fresh.groupId,
    ])
    keep.assertStatus(200)
    assert.sameMembers(await PermissionFixtures.membershipsOf(target.userId), [
      target.groupId,
      fresh.groupId,
    ])
  })

  test('the self-lock: the session does not leave the group that gives it USERS_MANAGE', async ({
    client,
    assert,
  }) => {
    const { session, userId, groupId } = await PermissionFixtures.manager(
      client,
      [USERS_MANAGE],
    )
    const plain = await PermissionFixtures.group([])
    const twin = await PermissionFixtures.group([USERS_MANAGE])

    const locked = await client
      .put(route(userId))
      .cookies(session)
      .json({ groupIds: [plain] })
    const swapped = await client
      .put(route(userId))
      .cookies(session)
      .json({ groupIds: [twin] })
    const still = await client.get(route(userId)).cookies(session)

    locked.assertStatus(403)
    assert.equal(
      body(locked, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
    )
    swapped.assertStatus(200)
    assert.deepEqual(await PermissionFixtures.membershipsOf(userId), [twin])
    assert.notEqual(twin, groupId)
    still.assertStatus(200)
  })

  test('leaving one group while the other is archived, at once: one of the two is refused', async ({
    client,
    assert,
  }) => {
    const management = [GROUPS_MANAGE, USERS_MANAGE]
    const { session, userId } = await PermissionFixtures.manager(
      client,
      management,
    )

    for (let round = 0; round < PermissionFixtures.RACE_ROUNDS; round += 1) {
      const [, twinId] = await PermissionFixtures.twoGroupsOf(
        userId,
        management,
      )

      const responses = await Promise.all([
        client
          .put(route(userId))
          .cookies(session)
          .json({ groupIds: [twinId] }),
        client
          .patch(`/administration/permission-groups/${twinId}/archive`)
          .cookies(session),
      ])

      // The loser is the self-lock (403) or, when the archive won, the group that is no longer
      // live (404): either way one change holds and the account keeps its management.
      const statuses = responses.map((response) => response.status())
      assert.lengthOf(
        statuses.filter((status) => status === 200),
        1,
      )
      assert.includeMembers([200, 403, 404], statuses)
      assert.deepEqual(await PermissionFixtures.capabilityOf(userId), [
        GROUPS_MANAGE,
        USERS_MANAGE,
      ])
    }
  }).timeout(60_000)

  test('an id of no live group or of no account is 404 and nothing changes', async ({
    client,
    assert,
  }) => {
    const manager = await PermissionFixtures.manager(client, [USERS_MANAGE])
    const target = await PermissionFixtures.manager(client, [])
    const archived = await PermissionFixtures.group([])
    await PermissionFixtures.archive(archived)

    const noGroup = await client
      .put(route(target.userId))
      .cookies(manager.session)
      .json({ groupIds: [target.groupId, archived] })
    const noAccount = await client
      .put(route(randomUUID()))
      .cookies(manager.session)
      .json({ groupIds: [] })

    noGroup.assertStatus(404)
    assert.equal(
      body(noGroup, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
    )
    noAccount.assertStatus(404)
    assert.equal(
      body(noAccount, ErrorEnvelope).code,
      'ADMINISTRATION_USER_NOT_FOUND',
    )
    assert.deepEqual(await PermissionFixtures.membershipsOf(target.userId), [
      target.groupId,
    ])
  })

  test(`more than ${USER_GROUPS_MAX} groups is 422, and without USERS_MANAGE is 403`, async ({
    client,
  }) => {
    const manager = await PermissionFixtures.manager(client, [USERS_MANAGE])
    const other = await PermissionFixtures.manager(client, [GROUPS_MANAGE])

    const tooMany = await client
      .put(route(manager.userId))
      .cookies(manager.session)
      .json({
        groupIds: Array.from({ length: USER_GROUPS_MAX + 1 }, () =>
          randomUUID(),
        ),
      })
    const refused = await client
      .put(route(manager.userId))
      .cookies(other.session)
      .json({ groupIds: [] })

    tooMany.assertStatus(422)
    refused.assertStatus(403)
  })
})
