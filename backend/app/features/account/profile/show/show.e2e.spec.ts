import { test } from '@japa/runner'

import {
  AccountProfileShowResponse,
  KIT_PERMISSION,
  PERMISSIONS,
} from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import {
  authenticate,
  authenticateAsAdministrator,
  body,
  resetDatabase,
} from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'
import { loginOf } from '#tests/users-fixtures'

test.group('account/profile > show', (group) => {
  group.each.setup(() => resetDatabase())

  test('answers with the account of the session, with no password', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsAdministrator(client)

    const response = await client.get('/account/profile').cookies(session)

    response.assertStatus(200)
    const profile = body(response, AccountProfileShowResponse)
    assert.isString(profile.name)
    assert.notProperty(response.body(), 'password')
    assert.property(response.body(), 'tenant')
  })

  test('an account in no group has no capability and is not the owner', async ({
    client,
    assert,
  }) => {
    const user = await UserFactory.create()
    const session = await authenticate(client, loginOf(user), FACTORY_PASSWORD)

    const response = await client.get('/account/profile').cookies(session)

    response.assertStatus(200)
    const profile = body(response, AccountProfileShowResponse)
    assert.deepEqual(profile.capabilities, [])
    assert.isFalse(profile.isPlatformOwner)
  })

  test('the capabilities are the union of the account groups, and a change holds on the next request', async ({
    client,
    assert,
  }) => {
    const user = await UserFactory.create()
    const session = await authenticate(client, loginOf(user), FACTORY_PASSWORD)
    const managers = await PermissionFixtures.group([
      KIT_PERMISSION.USERS_MANAGE,
    ])
    const auditors = await PermissionFixtures.group([
      KIT_PERMISSION.AUDIT_LOGS_READ,
    ])
    await PermissionFixtures.join(user.id, managers)
    await PermissionFixtures.join(user.id, auditors)

    const both = await client.get('/account/profile').cookies(session)
    await PermissionFixtures.leave(user.id, managers)
    const one = await client.get('/account/profile').cookies(session)

    assert.sameMembers(body(both, AccountProfileShowResponse).capabilities, [
      KIT_PERMISSION.USERS_MANAGE,
      KIT_PERMISSION.AUDIT_LOGS_READ,
    ])
    assert.deepEqual(body(one, AccountProfileShowResponse).capabilities, [
      KIT_PERMISSION.AUDIT_LOGS_READ,
    ])
    assert.isFalse(body(one, AccountProfileShowResponse).isPlatformOwner)
  })

  test('the platform owner is flagged and carries the whole catalog', async ({
    client,
    assert,
  }) => {
    const owner = await UserFactory.apply('platformOwner').create()
    const session = await authenticate(client, loginOf(owner), FACTORY_PASSWORD)

    const response = await client.get('/account/profile').cookies(session)

    const profile = body(response, AccountProfileShowResponse)
    assert.isTrue(profile.isPlatformOwner)
    assert.sameMembers(profile.capabilities, [...PERMISSIONS])
  })

  test('without a session is 401', async ({ client }) => {
    const response = await client.get('/account/profile')

    response.assertStatus(401)
  })
})
