import { test } from '@japa/runner'

import {
  ErrorEnvelope,
  KIT_PERMISSION,
  LookupPermissionGroupResponse,
  z,
} from '@maiyu/shared'

import {
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE } = KIT_PERMISSION

const Page = z.object({ data: z.array(LookupPermissionGroupResponse) })

test.group('lookup/permission-groups > paginate', (group) => {
  group.each.setup(async () => {
    await resetDatabase()
    await PermissionFixtures.clear()
  })

  test('who holds only USERS_MANAGE reads the live groups, with assignable by the grant ceiling', async ({
    client,
    assert,
  }) => {
    const { session, groupId } = await PermissionFixtures.manager(client, [
      USERS_MANAGE,
    ])
    const above = await PermissionFixtures.group([GROUPS_MANAGE])
    const system = await PermissionFixtures.system([])
    const archived = await PermissionFixtures.group([])
    await PermissionFixtures.archive(archived)

    const response = await client
      .get('/lookup/permission-groups')
      .cookies(session)

    response.assertStatus(200)
    const items = body(response, Page).data
    assert.sameMembers(
      items.map((item) => item.id),
      [groupId, above, system],
    )
    assert.sameMembers(
      items.filter((item) => item.assignable).map((item) => item.id),
      [groupId, system],
    )
    assert.deepEqual(
      items.filter((item) => item.system).map((item) => item.id),
      [system],
    )
  })

  test('the platform owner may assign every group', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    await PermissionFixtures.group([GROUPS_MANAGE, USERS_MANAGE])

    const response = await client
      .get('/lookup/permission-groups')
      .cookies(session)

    const items = body(response, Page).data
    assert.lengthOf(items, 1)
    assert.isTrue(items.every((item) => item.assignable))
  })

  test('without a session is 401, and without USERS_MANAGE is 403, even for who manages groups', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])

    const anonymous = await client.get('/lookup/permission-groups')
    const refused = await client
      .get('/lookup/permission-groups')
      .cookies(session)

    anonymous.assertStatus(401)
    refused.assertStatus(403)
    assert.equal(body(refused, ErrorEnvelope).code, 'ACCESS_DENIED')
  })

  test('a page size above the ceiling is 422', async ({ client }) => {
    const { session } = await PermissionFixtures.manager(client, [USERS_MANAGE])

    const response = await client
      .get('/lookup/permission-groups')
      .qs({ perPage: 100000 })
      .cookies(session)

    response.assertStatus(422)
  })
})
