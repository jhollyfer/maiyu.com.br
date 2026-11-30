import { randomUUID } from 'node:crypto'

import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import { UserFactory } from '#database/factories/user.factory'
import {
  authenticateAsPlatformAdministrator,
  authenticateAsPlatformOwner,
  resetDatabase,
} from '#tests/http-fixtures'
import { userExists } from '#tests/users-fixtures'

test.group('administration/users > delete', (group) => {
  group.each.setup(() => resetDatabase())

  test('only from the trash: a live account is 409 and stays, an archived one goes with 204', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const live = await UserFactory.create()
    const archived = await UserFactory.merge({
      deletedAt: DateTime.now(),
    }).create()

    const refused = await client
      .delete(`/administration/users/${live.id}`)
      .cookies(session)
    const removed = await client
      .delete(`/administration/users/${archived.id}`)
      .cookies(session)
    const missing = await client
      .delete(`/administration/users/${randomUUID()}`)
      .cookies(session)

    refused.assertStatus(409)
    assert.isTrue(await userExists(live.id))
    removed.assertStatus(204)
    assert.isFalse(await userExists(archived.id))
    missing.assertStatus(404)
  })

  test('the staff does not delete an archived account of its own role', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformAdministrator(client)
    const peer = await UserFactory.apply('platformAdministrator')
      .merge({ deletedAt: DateTime.now() })
      .create()

    const response = await client
      .delete(`/administration/users/${peer.id}`)
      .cookies(session)

    response.assertStatus(403)
    assert.isTrue(await userExists(peer.id))
  })
})
