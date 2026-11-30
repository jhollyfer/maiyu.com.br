import { test } from '@japa/runner'

import { ACTIVE_STATUS, PLATFORM_ROLE, type PlatformRole } from '@maiyu/shared'

import { User } from '#domain/user/user.entity'
import { rightOf } from '#tests/either-fixtures'

const BASE = {
  id: 'u1',
  name: 'Ana',
  password: 'Senha@123',
  platformRole: PLATFORM_ROLE.USER,
  now: new Date('2026-11-11T12:00:00Z'),
}

test.group('domain > user (unit)', () => {
  test('an account with only an e-mail, or only a phone, is born', ({
    assert,
  }) => {
    const byEmail = rightOf(User.create({ ...BASE, email: 'ana@mail.com' }))
    const byPhone = rightOf(User.create({ ...BASE, phone: '+5597991234567' }))

    assert.deepInclude(byEmail.snapshot(), {
      email: 'ana@mail.com',
      phone: null,
    })
    assert.deepInclude(byPhone.snapshot(), {
      email: null,
      phone: '+5597991234567',
    })
  })

  test('an account without a name, or with a blank one, is refused', ({
    assert,
  }) => {
    for (const name of ['', '   '])
      assert.deepEqual(
        User.create({ ...BASE, name, email: 'ana@mail.com' }).value,
        { code: 'USER_NAME_EMPTY' },
      )
  })

  test('an account with neither is refused', ({ assert }) => {
    for (const contact of [{}, { email: null, phone: null }])
      assert.deepEqual(User.create({ ...BASE, ...contact }).value, {
        code: 'USER_CONTACT_REQUIRED',
      })
  })
})

test.group('domain > user > administration (unit)', () => {
  const owner = { id: 'o1', platformRole: PLATFORM_ROLE.OWNER }
  const staff = { id: 's1', platformRole: PLATFORM_ROLE.ADMINISTRATOR }

  function account(platformRole: PlatformRole, id = 'u1'): User {
    return rightOf(
      User.create({ ...BASE, id, platformRole, email: `${id}@mail.com` }),
    )
  }

  test('an account manages only the accounts below its role, and its own', ({
    assert,
  }) => {
    assert.isTrue(account(PLATFORM_ROLE.USER).manageableBy(staff))
    assert.isTrue(account(PLATFORM_ROLE.ADMINISTRATOR).manageableBy(owner))
    assert.isFalse(account(PLATFORM_ROLE.ADMINISTRATOR).manageableBy(staff))
    assert.isFalse(account(PLATFORM_ROLE.OWNER, 'o2').manageableBy(owner))
    assert.isTrue(
      account(PLATFORM_ROLE.ADMINISTRATOR, 's1').manageableBy(staff),
    )
  })

  test('no role grants the owner, and the staff grants only the plain account', ({
    assert,
  }) => {
    assert.isFalse(User.outranks(PLATFORM_ROLE.OWNER, PLATFORM_ROLE.OWNER))
    assert.isTrue(
      User.outranks(PLATFORM_ROLE.OWNER, PLATFORM_ROLE.ADMINISTRATOR),
    )
    assert.isFalse(
      User.outranks(PLATFORM_ROLE.ADMINISTRATOR, PLATFORM_ROLE.ADMINISTRATOR),
    )
    assert.isTrue(
      User.outranks(PLATFORM_ROLE.ADMINISTRATOR, PLATFORM_ROLE.USER),
    )
  })

  test('the own role or status is a change of access; the same value or the name is not', ({
    assert,
  }) => {
    const self = account(PLATFORM_ROLE.ADMINISTRATOR, 's1')

    assert.isTrue(
      self.changesOwnAccess(staff, { platformRole: PLATFORM_ROLE.USER }),
    )
    assert.isTrue(
      self.changesOwnAccess(staff, { status: ACTIVE_STATUS.INACTIVE }),
    )
    assert.isFalse(
      self.changesOwnAccess(staff, {
        name: 'Bia',
        platformRole: PLATFORM_ROLE.ADMINISTRATOR,
      }),
    )
    assert.isFalse(
      account(PLATFORM_ROLE.USER).changesOwnAccess(staff, {
        status: ACTIVE_STATUS.INACTIVE,
      }),
    )
  })

  test('the trash: archive once, unarchive once, delete only from the trash', ({
    assert,
  }) => {
    const user = account(PLATFORM_ROLE.USER)
    const at = new Date('2026-11-12T00:00:00Z')

    assert.deepEqual(user.deletable().value, { code: 'USER_NOT_ARCHIVED' })
    assert.isTrue(user.archive(at).isRight())
    assert.deepEqual(user.snapshot().deletedAt, at)
    assert.deepEqual(user.archive(at).value, { code: 'USER_ALREADY_ARCHIVED' })
    assert.isTrue(user.deletable().isRight())
    assert.isTrue(user.unarchive().isRight())
    assert.deepEqual(user.unarchive().value, { code: 'USER_NOT_ARCHIVED' })
  })

  test('revive brings an archived account back live and active, with what was typed now', ({
    assert,
  }) => {
    const user = account(PLATFORM_ROLE.USER)
    const now = new Date('2026-11-13T00:00:00Z')
    const typed = {
      name: 'Bia',
      password: 'Outra@123',
      platformRole: PLATFORM_ROLE.ADMINISTRATOR,
    }

    assert.deepEqual(user.revive(typed, now).value, {
      code: 'USER_NOT_ARCHIVED',
    })
    user.administer({ status: ACTIVE_STATUS.INACTIVE }, now)
    user.archive(now)

    rightOf(user.revive(typed, now))
    assert.deepInclude(user.snapshot(), {
      id: 'u1',
      name: 'Bia',
      password: 'Outra@123',
      platformRole: PLATFORM_ROLE.ADMINISTRATOR,
      status: ACTIVE_STATUS.ACTIVE,
      deletedAt: null,
    })
  })
})
