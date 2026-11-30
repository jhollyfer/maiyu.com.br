import { test } from '@japa/runner'

import {
  AdministrationPermissionGroupResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
  TRASHED_MODE,
  z,
} from '@maiyu/shared'

import { body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE } = KIT_PERMISSION
const Page = z.object({ data: z.array(AdministrationPermissionGroupResponse) })

test.group('administration/permission-groups > paginate', (group) => {
  group.each.setup(() => resetDatabase())

  test('without a session is 401, and without GROUPS_MANAGE is 403', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [USERS_MANAGE])

    const anonymous = await client.get('/administration/permission-groups')
    const refused = await client
      .get('/administration/permission-groups')
      .cookies(session)

    anonymous.assertStatus(401)
    refused.assertStatus(403)
    assert.equal(body(refused, ErrorEnvelope).code, 'ACCESS_DENIED')
  })

  test('who holds GROUPS_MANAGE lists the live groups, the seed`s among them, and opens the trash', async ({
    client,
    assert,
  }) => {
    await PermissionFixtures.clear()
    const { session, groupId } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const system = await PermissionFixtures.system([USERS_MANAGE], 'spec-seed')
    await PermissionFixtures.archive(
      await PermissionFixtures.group([], 'spec-gone'),
    )

    const response = await client
      .get('/administration/permission-groups')
      .cookies(session)
    const trash = await client
      .get('/administration/permission-groups')
      .qs({ trashed: TRASHED_MODE.ONLY, search: 'GONE' })
      .cookies(session)

    response.assertStatus(200)
    const live = body(response, Page).data
    assert.sameMembers(
      live.map((item) => item.id),
      [groupId, system],
    )
    assert.isTrue(live.find((item) => item.id === system)?.system)
    assert.deepEqual(live.find((item) => item.id === groupId)?.permissions, [
      GROUPS_MANAGE,
    ])
    assert.deepEqual(
      body(trash, Page).data.map((item) => item.slug),
      ['spec-gone'],
    )
  })

  test('a sort column outside the list is 422', async ({ client }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])

    const response = await client
      .get('/administration/permission-groups')
      .qs({ sort: 'slug' })
      .cookies(session)

    response.assertStatus(422)
  })
})
