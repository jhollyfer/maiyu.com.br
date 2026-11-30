import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import {
  ACTIVE_STATUS,
  AdministrationUserResponse,
  ErrorEnvelope,
  PLATFORM_ROLE,
} from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import {
  authenticate,
  authenticateAsPlatformAdministrator,
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { loginOf } from '#tests/users-fixtures'

test.group('administration/users > update', (group) => {
  group.each.setup(() => resetDatabase())

  test('a new e-mail ends the sessions of the account in the same write; the name alone keeps them', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const target = await UserFactory.create()
    const theirs = await authenticate(client, loginOf(target), FACTORY_PASSWORD)

    const renamed = await client
      .put(`/administration/users/${target.id}`)
      .cookies(session)
      .json({ name: 'Nome Novo' })
    const kept = await client.get('/account/profile').cookies(theirs)
    const moved = await client
      .put(`/administration/users/${target.id}`)
      .cookies(session)
      .json({ email: 'novo@mail.com' })
    const ended = await client.get('/account/profile').cookies(theirs)

    renamed.assertStatus(200)
    kept.assertStatus(200)
    moved.assertStatus(200)
    assert.equal(body(moved, AdministrationUserResponse).email, 'novo@mail.com')
    ended.assertStatus(401)
  })

  test("nobody changes another account's password: the field is dropped", async ({
    client,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const target = await UserFactory.create()

    const response = await client
      .put(`/administration/users/${target.id}`)
      .cookies(session)
      .json({ name: 'Outro', password: 'Trocada@123' })

    response.assertStatus(200)
    await authenticate(client, loginOf(target), FACTORY_PASSWORD)
  })

  test('the own role and status are 403; a peer of the same role is 403; a taken e-mail is 409', async ({
    client,
    assert,
  }) => {
    const self = await UserFactory.apply('platformAdministrator').create()
    const session = await authenticate(client, loginOf(self), FACTORY_PASSWORD)
    const peer = await UserFactory.apply('platformAdministrator').create()
    const plain = await UserFactory.create()
    const other = await UserFactory.create()

    const ownStatus = await client
      .put(`/administration/users/${self.id}`)
      .cookies(session)
      .json({ status: ACTIVE_STATUS.INACTIVE })
    const onPeer = await client
      .put(`/administration/users/${peer.id}`)
      .cookies(session)
      .json({ name: 'X' })
    const raise = await client
      .put(`/administration/users/${plain.id}`)
      .cookies(session)
      .json({ platformRole: PLATFORM_ROLE.ADMINISTRATOR })
    const taken = await client
      .put(`/administration/users/${plain.id}`)
      .cookies(session)
      .json({ email: loginOf(other) })

    assert.equal(
      body(ownStatus, ErrorEnvelope).code,
      'ADMINISTRATION_USER_SELF',
    )
    ownStatus.assertStatus(403)
    onPeer.assertStatus(403)
    raise.assertStatus(403)
    taken.assertStatus(409)
    assert.properties(body(taken, ErrorEnvelope).errors ?? {}, ['email'])
  })

  test('a body without a change is 422', async ({ client }) => {
    const session = await authenticateAsPlatformAdministrator(client)
    const target = await UserFactory.create()

    const empty = await client
      .put(`/administration/users/${target.id}`)
      .cookies(session)
      .json({})

    empty.assertStatus(422)
  })

  test('the phone of an archived account is the 409 at the field, never a 500', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    await UserFactory.merge({
      phone: '+5597991113333',
      deletedAt: DateTime.now(),
    }).create()
    const target = await UserFactory.create()

    const response = await client
      .put(`/administration/users/${target.id}`)
      .cookies(session)
      .json({ phone: '(97) 99111-3333' })

    response.assertStatus(409)
    assert.properties(body(response, ErrorEnvelope).errors ?? {}, ['phone'])
  })
})
