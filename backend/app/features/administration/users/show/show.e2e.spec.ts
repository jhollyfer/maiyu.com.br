import { randomUUID } from 'node:crypto'

import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import { AdministrationUserResponse, ErrorEnvelope } from '@maiyu/shared'

import { UserFactory } from '#database/factories/user.factory'
import {
  authenticateAsPlatformOwner,
  body,
  keysOf,
  resetDatabase,
} from '#tests/http-fixtures'

test.group('administration/users > show', (group) => {
  group.each.setup(() => resetDatabase())

  test('the account, archived included, comes out field by field and without the password', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)
    const archived = await UserFactory.merge({
      deletedAt: DateTime.now(),
    }).create()

    const response = await client
      .get(`/administration/users/${archived.id}`)
      .cookies(session)

    response.assertStatus(200)
    assert.isNotNull(body(response, AdministrationUserResponse).deletedAt)
    assert.deepEqual(keysOf(response.body()), [
      'createdAt',
      'deletedAt',
      'email',
      'id',
      'name',
      'phone',
      'platformRole',
      'status',
      'updatedAt',
    ])
  })

  test('an unknown id is 404 and a malformed one 422', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)

    const missing = await client
      .get(`/administration/users/${randomUUID()}`)
      .cookies(session)
    const malformed = await client
      .get('/administration/users/abc')
      .cookies(session)

    missing.assertStatus(404)
    assert.equal(
      body(missing, ErrorEnvelope).code,
      'ADMINISTRATION_USER_NOT_FOUND',
    )
    malformed.assertStatus(422)
  })
})
