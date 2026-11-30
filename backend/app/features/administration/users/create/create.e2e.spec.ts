import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import {
  AdministrationUserResponse,
  ErrorEnvelope,
  PLATFORM_ROLE,
} from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import User from '#models/user'
import {
  authenticate,
  authenticateAsPlatformAdministrator,
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { loginOf, userExists } from '#tests/users-fixtures'

const NEW_PASSWORD = 'Nova@1234'

const typed = (email: string) => ({
  name: 'Bia Nova',
  email,
  password: NEW_PASSWORD,
  passwordConfirmation: NEW_PASSWORD,
})

test.group('administration/users > create', (group) => {
  group.each.setup(() => resetDatabase())

  test('the account is born active as `USER` when no role is asked, and signs in', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformAdministrator(client)

    const response = await client
      .post('/administration/users')
      .cookies(session)
      .json(typed('bia@mail.com'))

    response.assertStatus(201)
    const created = body(response, AdministrationUserResponse)
    assert.equal(created.platformRole, PLATFORM_ROLE.USER)
    assert.equal(created.status, 'ACTIVE')
    await authenticate(client, 'bia@mail.com', NEW_PASSWORD)
  })

  test('the server decides how far the role goes: the staff does not grant staff, nobody grants the owner', async ({
    client,
  }) => {
    const staff = await authenticateAsPlatformAdministrator(client)
    const owner = await authenticateAsPlatformOwner(client)

    const raised = await client
      .post('/administration/users')
      .cookies(staff)
      .json({
        ...typed('a@mail.com'),
        platformRole: PLATFORM_ROLE.ADMINISTRATOR,
      })
    const crowned = await client
      .post('/administration/users')
      .cookies(owner)
      .json({ ...typed('b@mail.com'), platformRole: PLATFORM_ROLE.OWNER })
    const granted = await client
      .post('/administration/users')
      .cookies(owner)
      .json({
        ...typed('c@mail.com'),
        platformRole: PLATFORM_ROLE.ADMINISTRATOR,
      })

    raised.assertStatus(403)
    crowned.assertStatus(403)
    granted.assertStatus(201)
  })

  test('the e-mail or the phone of a live account is the 409 at the field', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const taken = await UserFactory.merge({ phone: '+5597991110000' }).create()

    const email = await client
      .post('/administration/users')
      .cookies(session)
      .json(typed(loginOf(taken)))
    const phone = await client
      .post('/administration/users')
      .cookies(session)
      .json({ ...typed('nova@mail.com'), phone: '(97) 99111-0000' })

    email.assertStatus(409)
    assert.properties(body(email, ErrorEnvelope).errors ?? {}, ['email'])
    phone.assertStatus(409)
    assert.properties(body(phone, ErrorEnvelope).errors ?? {}, ['phone'])
  })

  test('the e-mail of an archived account brings it back, the same id, and ends its old sessions', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const archived = await UserFactory.create()
    const old = await authenticate(client, loginOf(archived), FACTORY_PASSWORD)
    archived.deletedAt = DateTime.now()
    await archived.save()

    const response = await client
      .post('/administration/users')
      .cookies(session)
      .json(typed(loginOf(archived)))

    response.assertStatus(201)
    const revived = body(response, AdministrationUserResponse)
    assert.equal(revived.id, archived.id)
    assert.isNull(revived.deletedAt)
    assert.equal(revived.name, 'Bia Nova')
    const stale = await client.get('/account/profile').cookies(old)
    stale.assertStatus(401)
    await authenticate(client, loginOf(archived), NEW_PASSWORD)
  })

  test('an archived account the session does not outrank is not brought back: 409', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformAdministrator(client)
    const peer = await UserFactory.apply('platformAdministrator')
      .merge({ deletedAt: DateTime.now() })
      .create()

    const response = await client
      .post('/administration/users')
      .cookies(session)
      .json(typed(loginOf(peer)))

    response.assertStatus(409)
    assert.isTrue(await userExists(peer.id))
  })

  test('the phone of an archived account is taken too: 409 at the field, or the account comes back when it signs in by phone only', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const holder = await UserFactory.merge({
      phone: '+5597991112222',
      deletedAt: DateTime.now(),
    }).create()
    const phoneOnly = await UserFactory.apply('byPhone')
      .merge({ deletedAt: DateTime.now() })
      .create()

    const taken = await client
      .post('/administration/users')
      .cookies(session)
      .json({ ...typed('outra@mail.com'), phone: '(97) 99111-2222' })
    const back = await client
      .post('/administration/users')
      .cookies(session)
      .json({
        ...typed('x@mail.com'),
        email: undefined,
        phone: phoneOnly.phone,
      })

    taken.assertStatus(409)
    assert.properties(body(taken, ErrorEnvelope).errors ?? {}, ['phone'])
    assert.isTrue(await userExists(holder.id))
    back.assertStatus(201)
    assert.equal(body(back, AdministrationUserResponse).id, phoneOnly.id)
  })

  test('the phone of an archived account that has an e-mail does not bring it back: 409 at the phone', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const archived = await UserFactory.merge({
      phone: '+5597991114444',
      deletedAt: DateTime.now(),
    }).create()

    const response = await client
      .post('/administration/users')
      .cookies(session)
      .json({ ...typed('x@mail.com'), email: undefined, phone: archived.phone })

    response.assertStatus(409)
    assert.properties(body(response, ErrorEnvelope).errors ?? {}, ['phone'])
    const kept = await User.findOrFail(archived.id)
    assert.isNotNull(kept.deletedAt)
    assert.equal(kept.email, archived.email)
  })
})
