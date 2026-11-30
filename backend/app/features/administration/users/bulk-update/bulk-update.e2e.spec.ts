import { randomUUID } from 'node:crypto'

import { test } from '@japa/runner'

import {
  ACTIVE_STATUS,
  Rule,
  AdministrationUserBulkUpdateResponse,
} from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import User from '#models/user'
import { authenticate, body, resetDatabase } from '#tests/http-fixtures'
import { loginOf } from '#tests/users-fixtures'

async function statusOf(id: string): Promise<string | undefined> {
  return (await User.find(id))?.status
}

test.group('administration/users > bulk-update', (group) => {
  group.each.setup(() => resetDatabase())

  test('"select all" skips the own account and every account the session does not outrank', async ({
    client,
    assert,
  }) => {
    const self = await UserFactory.apply('platformAdministrator').create()
    const session = await authenticate(client, loginOf(self), FACTORY_PASSWORD)
    const owner = await UserFactory.apply('platformOwner').create()
    const peer = await UserFactory.apply('platformAdministrator').create()
    const plain = await UserFactory.create()
    const theirs = await authenticate(client, loginOf(plain), FACTORY_PASSWORD)

    const response = await client
      .patch('/administration/users/bulk-update')
      .cookies(session)
      .json({
        ids: [self.id, owner.id, peer.id, plain.id, plain.id, randomUUID()],
        status: ACTIVE_STATUS.INACTIVE,
      })

    response.assertStatus(200)
    assert.equal(
      body(response, AdministrationUserBulkUpdateResponse).modified,
      1,
    )
    assert.equal(await statusOf(plain.id), ACTIVE_STATUS.INACTIVE)
    for (const kept of [self, owner, peer])
      assert.equal(await statusOf(kept.id), ACTIVE_STATUS.ACTIVE)
    const ended = await client.get('/account/profile').cookies(theirs)
    ended.assertStatus(401)
    const mine = await client.get('/account/profile').cookies(session)
    mine.assertStatus(200)
  })

  test('the owner reaches the staff; an account already in the status is not counted', async ({
    client,
    assert,
  }) => {
    const owner = await UserFactory.apply('platformOwner').create()
    const session = await authenticate(client, loginOf(owner), FACTORY_PASSWORD)
    const staff = await UserFactory.apply('platformAdministrator').create()
    const inactive = await UserFactory.merge({
      status: ACTIVE_STATUS.INACTIVE,
    }).create()

    const response = await client
      .patch('/administration/users/bulk-update')
      .cookies(session)
      .json({ ids: [staff.id, inactive.id], status: ACTIVE_STATUS.INACTIVE })

    assert.equal(
      body(response, AdministrationUserBulkUpdateResponse).modified,
      1,
    )
    assert.equal(await statusOf(staff.id), ACTIVE_STATUS.INACTIVE)
  })

  test(`more than ${Rule.BULK_IDS_MAX} ids is 422`, async ({ client }) => {
    const owner = await UserFactory.apply('platformOwner').create()
    const session = await authenticate(client, loginOf(owner), FACTORY_PASSWORD)
    const ids = Array.from({ length: Rule.BULK_IDS_MAX + 1 }, () =>
      randomUUID(),
    )

    const response = await client
      .patch('/administration/users/bulk-update')
      .cookies(session)
      .json({ ids, status: ACTIVE_STATUS.INACTIVE })

    response.assertStatus(422)
  })
})
