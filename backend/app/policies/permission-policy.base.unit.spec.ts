import type { AuthorizationResponse } from '@adonisjs/bouncer'
import { test } from '@japa/runner'

import {
  KIT_PERMISSION,
  PLATFORM_ROLE,
  type Actor,
  type Permission,
} from '@maiyu/shared'

import PermissionPolicy from '#policies/permission-policy.base'

/** A policy over the base, the way a resource's policy reads it: the permission, then the entity. */
class NotePolicy extends PermissionPolicy {
  edit(actor: Actor, reachable: boolean): true | AuthorizationResponse {
    if (!reachable) return this.hidden('NOTE_NOT_FOUND', 'notes.not_found')
    if (!this.allows(actor, KIT_PERMISSION.STORAGES_MANAGE))
      return this.forbidden('NOTE_FORBIDDEN', 'notes.forbidden')

    return true
  }
}

/** The actor with the permissions `auth()` read, or with none read when `permissions` is omitted. */
function actor(permissions?: ReadonlyArray<Permission>): Actor {
  const base: Actor = {
    id: 'user-1',
    email: 'pessoa@mail.com',
    phone: null,
    platformRole: PLATFORM_ROLE.USER,
    tenant: null,
    avatarId: null,
  }
  if (permissions === undefined) return base

  return { ...base, permissions: [...permissions] }
}

function outcome(result: true | AuthorizationResponse) {
  if (result === true) return true

  return { status: result.status, code: result.message }
}

/** The base called directly, without route or Bouncer (`_standards/backend.md` §4.6, §4.14). */
test.group('PermissionPolicy (unit)', () => {
  const policy = new NotePolicy()

  test('the permission of the actor allows', ({ assert }) => {
    assert.isTrue(
      outcome(policy.edit(actor([KIT_PERMISSION.STORAGES_MANAGE]), true)),
    )
  })

  test('without the permission, or with no permissions read, is 403', ({
    assert,
  }) => {
    const denied = { status: 403, code: 'NOTE_FORBIDDEN' }

    assert.deepEqual(
      outcome(policy.edit(actor([KIT_PERMISSION.USERS_MANAGE]), true)),
      denied,
    )
    assert.deepEqual(outcome(policy.edit(actor(), true)), denied)
  })

  test('a record out of reach is the 404 of the missing one, whatever the permission', ({
    assert,
  }) => {
    assert.deepEqual(
      outcome(policy.edit(actor([KIT_PERMISSION.STORAGES_MANAGE]), false)),
      { status: 404, code: 'NOTE_NOT_FOUND' },
    )
  })
})
