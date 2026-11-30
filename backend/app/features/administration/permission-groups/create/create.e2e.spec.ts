import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import {
  AdministrationPermissionGroupResponse,
  ErrorEnvelope,
  KIT_PERMISSION,
  PERMISSIONS,
} from '@maiyu/shared'

import { SignUpGroupConfig } from '#database/data/permission-groups'
import {
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION

const PAYLOAD = {
  name: 'Editores',
  slug: 'spec-editors',
  description: 'Quem publica',
  permissions: [GROUPS_MANAGE],
}

test.group('administration/permission-groups > create', (group) => {
  group.each.setup(() => resetDatabase())

  test('a group within what the session holds is born with 201', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])

    const response = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json(PAYLOAD)

    response.assertStatus(201)
    const created = body(response, AdministrationPermissionGroupResponse)
    assert.deepInclude(created, {
      name: 'Editores',
      slug: 'spec-editors',
      description: 'Quem publica',
      system: false,
      permissions: [GROUPS_MANAGE],
      deletedAt: null,
    })
    assert.deepEqual(await PermissionFixtures.grantsOf(created.id), [
      GROUPS_MANAGE,
    ])
  })

  test('the grant ceiling: a permission the session does not hold is 403 and no group is born', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])

    const response = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json({ ...PAYLOAD, permissions: [GROUPS_MANAGE, STORAGES_MANAGE] })
    const listed = await client
      .get('/administration/permission-groups')
      .qs({ search: PAYLOAD.slug })
      .cookies(session)

    response.assertStatus(403)
    assert.equal(
      body(response, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_CEILING',
    )
    assert.lengthOf(body(listed).data, 0)
  })

  test('the platform owner grants the whole catalog', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)

    const response = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json({ ...PAYLOAD, permissions: PERMISSIONS })

    response.assertStatus(201)
    assert.sameMembers(
      body(response, AdministrationPermissionGroupResponse).permissions,
      PERMISSIONS,
    )
  })

  test('a group is not born with the sign-up slug and a management permission', async ({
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

    const refused = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json({ ...PAYLOAD, slug: 'spec-sign-up', permissions: [USERS_MANAGE] })
    const allowed = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json({ ...PAYLOAD, slug: 'spec-sign-up', permissions: [] })

    refused.assertStatus(403)
    assert.equal(
      body(refused, ErrorEnvelope).code,
      'ADMINISTRATION_PERMISSION_GROUP_SIGN_UP',
    )
    allowed.assertStatus(201)
  })

  test('the slug of a live group is 409 at the field; of an archived one it is free', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
    ])
    await PermissionFixtures.group([], 'spec-editors')

    const taken = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json(PAYLOAD)
    await PermissionFixtures.archive(
      await PermissionFixtures.group([], 'spec-old'),
    )
    const free = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json({ ...PAYLOAD, slug: 'spec-old' })

    taken.assertStatus(409)
    const envelope = body(taken, ErrorEnvelope)
    assert.equal(envelope.code, 'PERMISSION_GROUP_SLUG_TAKEN')
    assert.property(envelope.errors, 'slug')
    free.assertStatus(201)
  })

  test('a slug that is not lowercase words, or a permission outside the catalog, is 422', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [
      GROUPS_MANAGE,
      USERS_MANAGE,
    ])

    const response = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json({
        ...PAYLOAD,
        slug: 'Meus Editores',
        permissions: ['EVERYTHING_MANAGE'],
      })

    response.assertStatus(422)
    assert.containsSubset(
      Object.keys(body(response, ErrorEnvelope).errors ?? {}),
      ['slug'],
    )
  })

  test('without GROUPS_MANAGE is 403 before anything else', async ({
    client,
    assert,
  }) => {
    const { session } = await PermissionFixtures.manager(client, [USERS_MANAGE])

    const response = await client
      .post('/administration/permission-groups')
      .cookies(session)
      .json({ ...PAYLOAD, permissions: [] })

    response.assertStatus(403)
    assert.equal(body(response, ErrorEnvelope).code, 'ACCESS_DENIED')
  })
})
