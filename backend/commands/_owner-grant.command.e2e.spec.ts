import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import { PLATFORM_ROLE } from '@maiyu/shared'

import OwnerGrant from '#commands/owner-grant.command'
import { UserFactory } from '#database/factories/user.factory'
import User from '#models/user'
import { resetDatabase } from '#tests/http-fixtures'

/** `node ace owner:grant <email>` (DECISIONS.md #1050): the platform owner comes from here, never a screen. */
test.group('owner > grant', (group) => {
  group.each.setup(() => resetDatabase())

  async function grant(email: string) {
    const ace = await app.container.make('ace')
    const command = await ace.create(OwnerGrant, [email])
    await command.exec()

    return command
  }

  test('makes the live account with the e-mail, in any case, the platform owner', async ({
    assert,
  }) => {
    const user = await UserFactory.merge({ email: 'ana@mail.com' }).create()

    const command = await grant('ANA@mail.com')

    assert.equal(command.exitCode, 0)
    await user.refresh()
    assert.equal(user.platformRole, PLATFORM_ROLE.OWNER)
  })

  test('an unknown or archived e-mail changes nothing and exits 1', async ({
    assert,
  }) => {
    const gone = await UserFactory.merge({
      email: 'gone@mail.com',
      deletedAt: DateTime.now(),
    }).create()

    assert.equal((await grant('nobody@mail.com')).exitCode, 1)
    assert.equal((await grant('gone@mail.com')).exitCode, 1)

    const row = await User.query().where('id', gone.id).firstOrFail()
    assert.equal(row.platformRole, PLATFORM_ROLE.USER)
  })
})
