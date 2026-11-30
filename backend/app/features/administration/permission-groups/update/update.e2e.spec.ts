import { randomUUID } from 'node:crypto'

import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import {
  AdministrationPermissionGroupResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
} from '@maiyu/shared'

import { SignUpGroupConfig } from '#database/data/permission-groups'
import {
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE, AUDIT_LOGS_READ } =
  KIT_PERMISSION

const EDIT = { name: 'Outro nome', description: null }

test.group('administration/permission-groups > update', (group) => {
  group.each.setup(() => resetDatabase())

  test('the edit replaces name, description and permissions, and holds for the members at their next request', async ({
    client,
    assert,
  }) => {
    const manager = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
      USERS_MANAGE,
    ])
    const member = await PermissionFixtures.manager(client, [])

    const before = await client
      .get('/administration/permissions')
      .cookies(member.session)
    const response = await client
      .put(`/administration/permission-groups/${member.groupId}`)
      .cookies(manager.session)
      .json({ ...EDIT, permissions: [GROUPS_MANAGE, GROUPS_MANAGE] })
    const after = await client
      .get('/administration/permissions')
      .cookies(member.session)

    before.assertStatus(403)
    response.assertStatus(200)
    assert.deepInclude(body(response, AdministrationPermissionGroupResponse), {
      name: 'Outro nome',
      description: null,
      permissions: [GROUPS_MANAGE],
    })
    assert.deepEqual(await PermissionFixtures.grantsOf(member.groupId), [
      GROUPS_MANAGE,
    ])
    after.assertStatus(200)
  })

  test('the grant ceiling: neither a group above the session nor a permission above it', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const above = await PermissionFixtures.group([STORAGES_MANAGE])
    const within = await PermissionFixtures.group([])

    const strip = await client
      .put(`/administration/permission-groups/${above}`)
      .cookies(session)
      .json({ ...EDIT, permissions: [] })
    const raise = await client
      .put(`/administration/permission-groups/${within}`)
      .cookies(session)
      .json({ ...EDIT, permissions: [AUDIT_LOGS_READ] })

    for (const response of [strip, raise]) {
      response.assertStatus(403)
      assert.equal(
        body(response, ErrorEnvelope).code,
        'ADMINISTRATION_PERMISSION_GROUP_CEILING',
      )
    }
    assert.deepEqual(await PermissionFixtures.grantsOf(above), [
      STORAGES_MANAGE,
    ])
    assert.deepEqual(await PermissionFixtures.grantsOf(within), [])
  })

  test('the self-lock: the session does not take GROUPS_MANAGE from its only group that grants it', async ({
    client,
    assert,
  }) => {
    const { session, groupId, userId } = await PermissionFixtures.manager(
      client,
      [GROUPS_MANAGE, USERS_MANAGE],
    )

    const locked = await client
      .put(`/administration/permission-groups/${groupId}`)
      .cookies(session)
      .json({ ...EDIT, permissions: [USERS_MANAGE] })
    await PermissionFixtures.join(
      userId,
      await PermissionFixtures.group([GROUPS_MANAGE]),
    )
    const covered = await client
      .put(`/administration/permission-groups/${groupId}`)
      .cookies(session)
      .json({ ...EDIT, permissions: [USERS_MANAGE] })

    locked.assertStatus(403)
    assert.equal(
      body(locked, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
    )
    covered.assertStatus(200)
    assert.deepEqual(await PermissionFixtures.grantsOf(groupId), [USERS_MANAGE])
  })

  test('two edits at once, each clearing one of the two groups that give the management: one is refused', async ({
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
            .put(`/administration/permission-groups/${id}`)
            .cookies(session)
            .json({ ...EDIT, permissions: [] }),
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

  test('two managers at once, each clearing the group of the other: one is refused and keeps the management', async ({
    client,
    assert,
  }) => {
    const one = await PermissionFixtures.manager(client, [GROUPS_MANAGE])
    const other = await PermissionFixtures.manager(client, [GROUPS_MANAGE])

    for (let round = 0; round < PermissionFixtures.RACE_ROUNDS; round += 1) {
      await PermissionFixtures.regrant(one.groupId, [GROUPS_MANAGE])
      await PermissionFixtures.regrant(other.groupId, [GROUPS_MANAGE])

      const responses = await Promise.all([
        client
          .put(`/administration/permission-groups/${other.groupId}`)
          .cookies(one.session)
          .json({ ...EDIT, permissions: [] }),
        client
          .put(`/administration/permission-groups/${one.groupId}`)
          .cookies(other.session)
          .json({ ...EDIT, permissions: [] }),
      ])

      assert.deepEqual(
        responses.map((response) => response.status()).toSorted(),
        [200, 403],
      )
      const left = [
        ...(await PermissionFixtures.capabilityOf(one.userId)),
        ...(await PermissionFixtures.capabilityOf(other.userId)),
      ]
      assert.deepEqual(left, [GROUPS_MANAGE])
    }
  }).timeout(60_000)

  test('the sign-up group does not receive the management, not even from the platform owner', async ({
    client,
    assert,
    cleanup,
  }) => {
    // The spec's own sign-up group, never the project's list.
    app.container.swap(
      SignUpGroupConfig,
      () => new SignUpGroupConfig('spec-sign-up', []),
    )
    cleanup(() => app.container.restore(SignUpGroupConfig))
    const session = await authenticateAsPlatformOwner(client)
    const signUp = await PermissionFixtures.system([], 'spec-sign-up')

    const refused = await client
      .put(`/administration/permission-groups/${signUp}`)
      .cookies(session)
      .json({ ...EDIT, permissions: [AUDIT_LOGS_READ, GROUPS_MANAGE] })
    const allowed = await client
      .put(`/administration/permission-groups/${signUp}`)
      .cookies(session)
      .json({ ...EDIT, permissions: [AUDIT_LOGS_READ] })

    refused.assertStatus(403)
    assert.equal(
      body(refused, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_SIGN_UP',
    )
    allowed.assertStatus(200)
    assert.deepEqual(await PermissionFixtures.grantsOf(signUp), [
      AUDIT_LOGS_READ,
    ])
  })

  test('a group in the trash or of no id is 404, and a body without the permissions is 422', async ({
    client,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    const archived = await PermissionFixtures.group([])
    await PermissionFixtures.archive(archived)

    const inTrash = await client
      .put(`/administration/permission-groups/${archived}`)
      .cookies(session)
      .json({ ...EDIT, permissions: [] })
    const missing = await client
      .put(`/administration/permission-groups/${randomUUID()}`)
      .cookies(session)
      .json({ ...EDIT, permissions: [] })
    const invalid = await client
      .put(`/administration/permission-groups/${archived}`)
      .cookies(session)
      .json(EDIT)

    inTrash.assertStatus(404)
    missing.assertStatus(404)
    invalid.assertStatus(422)
  })
})
