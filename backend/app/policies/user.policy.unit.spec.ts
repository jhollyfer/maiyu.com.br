import type { AuthorizationResponse } from '@adonisjs/bouncer'
import { test } from '@japa/runner'

import {
  ACTIVE_STATUS,
  PLATFORM_ROLE,
  type Actor,
  type PlatformRole,
} from '@maiyu/shared'

import { User } from '#domain/user/user.entity'
import UserPolicy from '#policies/user.policy'
import { rightOf } from '#tests/either-fixtures'

/** The status and the `code` of a denial, or `true`: what the handler turns into the response. */
function outcome(result: true | AuthorizationResponse) {
  if (result === true) return true

  return { status: result.status, code: result.message }
}

function actor(id: string, platformRole: PlatformRole): Actor {
  return {
    id,
    email: `${id}@mail.com`,
    phone: null,
    platformRole,
    tenant: null,
    avatarId: null,
  }
}

function account(id: string, platformRole: PlatformRole): User {
  return rightOf(
    User.create({
      id,
      name: id,
      email: `${id}@mail.com`,
      password: 'Senha@123',
      platformRole,
      now: new Date('2026-11-11T12:00:00Z'),
    }),
  )
}

/** The policy called directly, without route or Bouncer (`_standards/backend.md` §4.6). */
test.group('UserPolicy', () => {
  const policy = new UserPolicy()
  const owner = actor('owner', PLATFORM_ROLE.OWNER)
  const staff = actor('staff', PLATFORM_ROLE.ADMINISTRATOR)
  const privileged = {
    status: 403,
    code: 'ADMINISTRATION_USER_PRIVILEGED',
  }
  const self = { status: 403, code: 'ADMINISTRATION_USER_SELF' }
  const roleForbidden = {
    status: 403,
    code: 'ADMINISTRATION_USER_ROLE_FORBIDDEN',
  }

  test('a missing account is the 404 of the not found, for every action', ({
    assert,
  }) => {
    const notFound = { status: 404, code: 'ADMINISTRATION_USER_NOT_FOUND' }

    assert.deepEqual(outcome(policy.update(owner, null, {})), notFound)
    assert.deepEqual(outcome(policy.trash(owner, null)), notFound)
  })

  test('the staff grants only the plain account; the owner grants the staff; nobody grants the owner', ({
    assert,
  }) => {
    assert.isTrue(policy.create(staff, PLATFORM_ROLE.USER))
    assert.deepEqual(
      outcome(policy.create(staff, PLATFORM_ROLE.ADMINISTRATOR)),
      roleForbidden,
    )
    assert.isTrue(policy.create(owner, PLATFORM_ROLE.ADMINISTRATOR))
    assert.deepEqual(
      outcome(policy.create(owner, PLATFORM_ROLE.OWNER)),
      roleForbidden,
    )
  })

  test('an account the session does not outrank is not edited nor trashed', ({
    assert,
  }) => {
    const peer = account('peer', PLATFORM_ROLE.ADMINISTRATOR)
    const theOwner = account('owner-2', PLATFORM_ROLE.OWNER)

    assert.deepEqual(
      outcome(policy.update(staff, peer, { name: 'X' })),
      privileged,
    )
    assert.deepEqual(outcome(policy.trash(staff, peer)), privileged)
    assert.deepEqual(outcome(policy.trash(owner, theOwner)), privileged)
    assert.isTrue(policy.trash(owner, peer))
  })

  test('on its own account the session edits the name, never the role, the status or the trash', ({
    assert,
  }) => {
    const mine = account('staff', PLATFORM_ROLE.ADMINISTRATOR)

    assert.isTrue(policy.update(staff, mine, { name: 'Bia' }))
    assert.deepEqual(
      outcome(policy.update(staff, mine, { status: ACTIVE_STATUS.INACTIVE })),
      self,
    )
    assert.deepEqual(
      outcome(policy.update(staff, mine, { platformRole: PLATFORM_ROLE.USER })),
      self,
    )
    assert.deepEqual(outcome(policy.trash(staff, mine)), self)
  })

  test('raising an account goes only up to below the session', ({ assert }) => {
    const plain = account('plain', PLATFORM_ROLE.USER)

    assert.deepEqual(
      outcome(
        policy.update(staff, plain, {
          platformRole: PLATFORM_ROLE.ADMINISTRATOR,
        }),
      ),
      roleForbidden,
    )
    assert.isTrue(
      policy.update(owner, plain, {
        platformRole: PLATFORM_ROLE.ADMINISTRATOR,
      }),
    )
  })
})
