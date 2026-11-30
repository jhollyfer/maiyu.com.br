import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import { AdministrationUserResponse, ErrorEnvelope } from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import {
  authenticate,
  authenticateAsPlatformAdministrator,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { loginOf } from '#tests/users-fixtures'

test.group('administration/users > unarchive', (group) => {
  group.each.setup(() => resetDatabase())

  test('the archived account comes back and signs in with its password; a live one is 409', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformAdministrator(client)
    const target = await UserFactory.merge({
      deletedAt: DateTime.now(),
    }).create()
    const live = await UserFactory.create()

    const back = await client
      .patch(`/administration/users/${target.id}/unarchive`)
      .cookies(session)
    const notArchived = await client
      .patch(`/administration/users/${live.id}/unarchive`)
      .cookies(session)

    back.assertStatus(200)
    assert.isNull(body(back, AdministrationUserResponse).deletedAt)
    await authenticate(client, loginOf(target), FACTORY_PASSWORD)
    notArchived.assertStatus(409)
    assert.equal(body(notArchived, ErrorEnvelope).code, 'USER_NOT_ARCHIVED')
  })
})
