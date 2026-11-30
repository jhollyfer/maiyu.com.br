import { randomUUID } from 'node:crypto'

import { test } from '@japa/runner'

import {
  AdministrationPermissionGroupBulkArchiveResponse,
  KIT_PERMISSION,
  Rule,
} from '@maiyu/shared'

import { body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION
const ROUTE = '/administration/permission-groups/bulk-archive'

async function archived(id: string): Promise<boolean | undefined> {
  return (await PermissionFixtures.read(id))?.archived
}

test.group('administration/permission-groups > bulk-archive', (group) => {
  group.each.setup(() => resetDatabase())

  test('"select all" skips what the single archive refuses, and the batch still goes', async ({
    client,
    assert,
  }) => {
    const { session, groupId } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
      USERS_MANAGE,
    ])
    const system = await PermissionFixtures.system([USERS_MANAGE], 'spec-seed')
    const above = await PermissionFixtures.group([STORAGES_MANAGE])
    const gone = await PermissionFixtures.group([])
    await PermissionFixtures.archive(gone)
    const plain = await PermissionFixtures.group([USERS_MANAGE])
    const empty = await PermissionFixtures.group([])

    const response = await client
      .patch(ROUTE)
      .cookies(session)
      .json({
        ids: [groupId, system, above, gone, plain, plain, empty, randomUUID()],
      })
    const mine = await client
      .get('/administration/permission-groups')
      .cookies(session)

    response.assertStatus(200)
    assert.equal(
      body(response, AdministrationPermissionGroupBulkArchiveResponse).modified,
      2,
    )
    assert.isTrue(await archived(plain))
    assert.isTrue(await archived(empty))
    for (const kept of [groupId, system, above])
      assert.isFalse(await archived(kept))
    mine.assertStatus(200)
  })

  test('of two groups that both give the session its management, the first of the list goes and the second stays', async ({
    client,
    assert,
  }) => {
    const { session, groupId, userId } = await PermissionFixtures.manager(
      client,
      [GROUPS_MANAGE],
    )
    const twin = await PermissionFixtures.group([GROUPS_MANAGE])
    await PermissionFixtures.join(userId, twin)

    const response = await client
      .patch(ROUTE)
      .cookies(session)
      .json({ ids: [twin, groupId] })
    const mine = await client
      .get('/administration/permission-groups')
      .cookies(session)

    assert.equal(
      body(response, AdministrationPermissionGroupBulkArchiveResponse).modified,
      1,
    )
    assert.isTrue(await archived(twin))
    assert.isFalse(await archived(groupId))
    mine.assertStatus(200)
  })

  test('two batches at once, each with one of the two groups that give the management: only one goes', async ({
    client,
    assert,
  }) => {
    const management = [GROUPS_MANAGE]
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
            .patch(ROUTE)
            .cookies(session)
            .json({ ids: [id] }),
        ),
      )

      assert.deepEqual(
        responses
          .map(
            (response) =>
              body(response, AdministrationPermissionGroupBulkArchiveResponse)
                .modified,
          )
          .toSorted(),
        [0, 1],
      )
      assert.deepEqual(await PermissionFixtures.capabilityOf(userId), [
        GROUPS_MANAGE,
      ])
    }
  }).timeout(60_000)

  test('two managers at once with the same ids in opposite order: no deadlock, each group goes once', async ({
    client,
    assert,
  }) => {
    const one = await PermissionFixtures.manager(client, [GROUPS_MANAGE])
    const other = await PermissionFixtures.manager(client, [GROUPS_MANAGE])

    for (let round = 0; round < PermissionFixtures.RACE_ROUNDS; round += 1) {
      const ids: string[] = []
      for (let index = 0; index < 8; index += 1)
        ids.push(await PermissionFixtures.group([]))

      const responses = await Promise.all([
        client.patch(ROUTE).cookies(one.session).json({ ids }),
        client
          .patch(ROUTE)
          .cookies(other.session)
          .json({ ids: ids.toReversed() }),
      ])

      assert.deepEqual(
        responses.map((response) => response.status()),
        [200, 200],
      )
      const modified = responses.map(
        (response) =>
          body(response, AdministrationPermissionGroupBulkArchiveResponse)
            .modified,
      )
      assert.equal(
        modified.reduce((sum, count) => sum + count, 0),
        ids.length,
      )
    }
  }).timeout(60_000)

  test(`more than ${Rule.BULK_IDS_MAX} ids is 422, and without GROUPS_MANAGE is 403`, async ({
    client,
  }) => {
    const manager = await PermissionFixtures.manager(client, [GROUPS_MANAGE])
    const other = await PermissionFixtures.manager(client, [USERS_MANAGE])

    const tooMany = await client
      .patch(ROUTE)
      .cookies(manager.session)
      .json({
        ids: Array.from({ length: Rule.BULK_IDS_MAX + 1 }, () => randomUUID()),
      })
    const refused = await client
      .patch(ROUTE)
      .cookies(other.session)
      .json({ ids: [manager.groupId] })

    tooMany.assertStatus(422)
    refused.assertStatus(403)
  })
})
