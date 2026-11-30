import { test } from '@japa/runner'

import { AdministrationUserResponse, ErrorEnvelope } from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import {
  authenticate,
  authenticateAsPlatformAdministrator,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { loginOf } from '#tests/users-fixtures'

test.group('administration/users > archive', (group) => {
  group.each.setup(() => resetDatabase())

  test('the account goes to the trash and its sessions end; twice is 409', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformAdministrator(client)
    const target = await UserFactory.create()
    const theirs = await authenticate(client, loginOf(target), FACTORY_PASSWORD)

    const archived = await client
      .patch(`/administration/users/${target.id}/archive`)
      .cookies(session)
    const again = await client
      .patch(`/administration/users/${target.id}/archive`)
      .cookies(session)
    const ended = await client.get('/account/profile').cookies(theirs)

    archived.assertStatus(200)
    assert.isNotNull(body(archived, AdministrationUserResponse).deletedAt)
    again.assertStatus(409)
    assert.equal(body(again, ErrorEnvelope).code, 'USER_ALREADY_ARCHIVED')
    ended.assertStatus(401)
  })

  test('the own account and a peer of the same role are 403', async ({
    client,
  }) => {
    const self = await UserFactory.apply('platformAdministrator').create()
    const session = await authenticate(client, loginOf(self), FACTORY_PASSWORD)
    const peer = await UserFactory.apply('platformAdministrator').create()

    const own = await client
      .patch(`/administration/users/${self.id}/archive`)
      .cookies(session)
    const onPeer = await client
      .patch(`/administration/users/${peer.id}/archive`)
      .cookies(session)

    own.assertStatus(403)
    onPeer.assertStatus(403)
  })
})
