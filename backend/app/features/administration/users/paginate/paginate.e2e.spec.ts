import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import { AdministrationUserResponse, PLATFORM_ROLE, z } from '@maiyu/shared'

import { UserFactory } from '#database/factories/user.factory'
import {
  authenticateAsAdministrator,
  authenticateAsPlatformAdministrator,
  authenticateAsPlatformOwner,
  body,
  keysOf,
  rawItems,
  resetDatabase,
} from '#tests/http-fixtures'

const Page = z.object({ data: z.array(AdministrationUserResponse) })

test.group('administration/users > paginate', (group) => {
  group.each.setup(() => resetDatabase())

  test('the platform staff lists the accounts by name, without the password, and searches', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformAdministrator(client)
    await UserFactory.merge({ name: 'Zélia Procurada' }).create()

    const response = await client
      .get('/administration/users')
      .qs({ search: 'procurada' })
      .cookies(session)

    response.assertStatus(200)
    const { data } = body(response, Page)
    assert.deepEqual(
      data.map((user) => user.name),
      ['Zélia Procurada'],
    )
    assert.notInclude(keysOf(rawItems(response, 'data')[0]), 'password')
  })

  test('the trash is a filter: only the archived with `trashed=only`, never by default', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const archived = await UserFactory.merge({
      deletedAt: DateTime.now(),
    }).create()

    const live = await client.get('/administration/users').cookies(session)
    const trash = await client
      .get('/administration/users')
      .qs({ trashed: 'only' })
      .cookies(session)

    assert.notInclude(
      body(live, Page).data.map((user) => user.id),
      archived.id,
    )
    assert.deepEqual(
      body(trash, Page).data.map((user) => user.id),
      [archived.id],
    )
  })

  test('the role filter narrows, and a tenant administrator does not enter', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const staff = await UserFactory.apply('platformAdministrator').create()

    const filtered = await client
      .get('/administration/users')
      .qs({ platformRole: PLATFORM_ROLE.ADMINISTRATOR })
      .cookies(session)
    const denied = await client
      .get('/administration/users')
      .cookies(await authenticateAsAdministrator(client))

    assert.deepEqual(
      body(filtered, Page).data.map((user) => user.id),
      [staff.id],
    )
    denied.assertStatus(403)
  })
})
