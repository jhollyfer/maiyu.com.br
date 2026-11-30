import { randomUUID } from 'node:crypto'

import { test } from '@japa/runner'

import {
  AdministrationPermissionGroupResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
  TRASHED_MODE,
  z,
} from '@maiyu/shared'

import { UserFactory } from '#database/factories/user.factory'
import { body, resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION
const Page = z.object({ data: z.array(AdministrationPermissionGroupResponse) })
const BASE = '/administration/permission-groups'

test.group('administration/permission-groups > delete', (group) => {
  group.each.setup(() => resetDatabase())

  test('the lifecycle: create, archive, list the trash, restore, archive, delete', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const member = await UserFactory.create()

    const created = await client
      .post(BASE)
      .cookies(session)
      .json({ name: 'Ciclo', slug: 'spec-cycle', permissions: [GROUPS_MANAGE] })
    const { id } = body(created, AdministrationPermissionGroupResponse)
    await PermissionFixtures.join(member.id, id)
    const live = await client.delete(`${BASE}/${id}`).cookies(session)
    const archived = await client
      .patch(`${BASE}/${id}/archive`)
      .cookies(session)
    const trash = await client
      .get(BASE)
      .qs({ trashed: TRASHED_MODE.ONLY })
      .cookies(session)
    const restored = await client
      .patch(`${BASE}/${id}/unarchive`)
      .cookies(session)
    const archivedAgain = await client
      .patch(`${BASE}/${id}/archive`)
      .cookies(session)
    const deleted = await client.delete(`${BASE}/${id}`).cookies(session)
    const gone = await client.get(`${BASE}/${id}`).cookies(session)

    created.assertStatus(201)
    live.assertStatus(409)
    assert.equal(
      body(live, ErrorEnvelope).code,
      'PERMISSION_GROUP_NOT_ARCHIVED',
    )
    archived.assertStatus(200)
    assert.deepEqual(
      body(trash, Page).data.map((item) => item.id),
      [id],
    )
    restored.assertStatus(200)
    archivedAgain.assertStatus(200)
    deleted.assertStatus(204)
    gone.assertStatus(404)
    assert.isNull(await PermissionFixtures.read(id))
    assert.deepEqual(await PermissionFixtures.grantsOf(id), [])
    assert.deepEqual(await PermissionFixtures.membershipsOf(member.id), [])
  })

  test('an id of no group is 404, and an archived group above the session is 403', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const above = await PermissionFixtures.group([STORAGES_MANAGE])
    await PermissionFixtures.archive(above)

    const missing = await client
      .delete(`${BASE}/${randomUUID()}`)
      .cookies(session)
    const refused = await client.delete(`${BASE}/${above}`).cookies(session)

    missing.assertStatus(404)
    refused.assertStatus(403)
    assert.equal(
      body(refused, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_CEILING',
    )
    assert.isNotNull(await PermissionFixtures.read(above))
  })
})
