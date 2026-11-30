import type { AuthorizationResponse } from '@adonisjs/bouncer'
import { test } from '@japa/runner'

import {
  KIT_PERMISSION,
  PERMISSIONS,
  PLATFORM_ROLE,
  type Actor,
  type Permission,
  type PlatformRole,
} from '@maiyu/shared'

import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import PermissionGroupPolicy from '#policies/permission-group.policy'

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION

const NOW = new Date('2026-11-29T12:00:00Z')

/** The status and the `code` of a denial, or `true`: what the handler turns into the response. */
function outcome(result: true | AuthorizationResponse) {
  if (result === true) return true

  return { status: result.status, code: result.message }
}

function actor(
  permissions: ReadonlyArray<Permission>,
  platformRole: PlatformRole = PLATFORM_ROLE.USER,
): Actor {
  return {
    id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    email: 'manager@mail.com',
    phone: null,
    platformRole,
    tenant: null,
    avatarId: null,
    permissions: [...permissions],
  }
}

let sequence = 0

function group(
  permissions: ReadonlyArray<Permission>,
  system = false,
): PermissionGroup {
  sequence += 1

  return PermissionGroup.restore({
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    slug: `group-${sequence}`,
    name: `Group ${sequence}`,
    description: null,
    system,
    permissions,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
  })
}

const EDIT = { name: 'x', description: null }

/** The policy called directly, without route or Bouncer (`_standards/backend.md` §4.6). */
test.group('PermissionGroupPolicy', () => {
  const policy = new PermissionGroupPolicy()
  const manager = actor([USERS_MANAGE, GROUPS_MANAGE])
  const owner = actor(PERMISSIONS, PLATFORM_ROLE.OWNER)
  const notFound = {
    status: 404,
    code: 'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
  }
  const ceiling = {
    status: 403,
    code: 'ADMINISTRATION_PERMISSION_GROUP_CEILING',
  }
  const selfLock = {
    status: 403,
    code: 'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
  }
  const system = { status: 403, code: 'ADMINISTRATION_PERMISSION_GROUP_SYSTEM' }

  test('create: only permissions the session holds', ({ assert }) => {
    assert.isTrue(
      outcome(
        policy.create(
          manager,
          { slug: 'editors', permissions: [USERS_MANAGE] },
          null,
        ),
      ),
    )
    assert.isTrue(
      outcome(
        policy.create(manager, { slug: 'editors', permissions: [] }, null),
      ),
    )
    assert.deepEqual(
      outcome(
        policy.create(
          manager,
          { slug: 'editors', permissions: [USERS_MANAGE, STORAGES_MANAGE] },
          null,
        ),
      ),
      ceiling,
    )
    assert.isTrue(
      outcome(
        policy.create(
          owner,
          { slug: 'editors', permissions: PERMISSIONS },
          null,
        ),
      ),
    )
  })

  test('update: a missing group is 404, one above the session or a grant above it is 403', ({
    assert,
  }) => {
    const within = group([USERS_MANAGE])
    const above = group([STORAGES_MANAGE])

    assert.deepEqual(
      outcome(
        policy.update(manager, null, { ...EDIT, permissions: [] }, [], null),
      ),
      notFound,
    )
    assert.deepEqual(
      outcome(
        policy.update(manager, above, { ...EDIT, permissions: [] }, [], null),
      ),
      ceiling,
    )
    assert.deepEqual(
      outcome(
        policy.update(
          manager,
          within,
          { ...EDIT, permissions: [STORAGES_MANAGE] },
          [],
          null,
        ),
      ),
      ceiling,
    )
    assert.isTrue(
      outcome(
        policy.update(
          manager,
          within,
          { ...EDIT, permissions: [GROUPS_MANAGE] },
          [],
          null,
        ),
      ),
    )
  })

  test('update: the session does not take the management from a group it is in', ({
    assert,
  }) => {
    const own = group([USERS_MANAGE, GROUPS_MANAGE])

    assert.deepEqual(
      outcome(
        policy.update(
          manager,
          own,
          { ...EDIT, permissions: [USERS_MANAGE] },
          [own],
          null,
        ),
      ),
      selfLock,
    )
    assert.isTrue(
      outcome(
        policy.update(owner, own, { ...EDIT, permissions: [] }, [own], null),
      ),
    )
  })

  test('archive: never a system group, a group above the session or the one that gives it the management', ({
    assert,
  }) => {
    const own = group([USERS_MANAGE, GROUPS_MANAGE])

    assert.deepEqual(outcome(policy.archive(manager, null, [])), notFound)
    assert.deepEqual(
      outcome(policy.archive(owner, group([USERS_MANAGE], true), [])),
      system,
    )
    assert.deepEqual(
      outcome(policy.archive(manager, group([STORAGES_MANAGE]), [])),
      ceiling,
    )
    assert.deepEqual(outcome(policy.archive(manager, own, [own])), selfLock)
    assert.isTrue(
      outcome(policy.archive(manager, group([USERS_MANAGE]), [own])),
    )
  })

  test('the sign-up group receives no management permission, at the birth or in an edit', ({
    assert,
  }) => {
    const signUp = {
      status: 403,
      code: 'ADMINISTRATION_PERMISSION_GROUP_SIGN_UP',
    }
    const member = PermissionGroup.restore({
      id: '00000000-0000-4000-8000-0000000000cc',
      slug: 'member',
      name: 'Membros',
      description: null,
      system: true,
      permissions: [],
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    })

    assert.deepEqual(
      outcome(
        policy.create(
          owner,
          { slug: 'member', permissions: [USERS_MANAGE] },
          'member',
        ),
      ),
      signUp,
    )
    assert.deepEqual(
      outcome(
        policy.update(
          owner,
          member,
          { ...EDIT, permissions: [GROUPS_MANAGE] },
          [],
          'member',
        ),
      ),
      signUp,
    )
    assert.isTrue(
      outcome(
        policy.update(
          owner,
          member,
          { ...EDIT, permissions: [STORAGES_MANAGE] },
          [],
          'member',
        ),
      ),
    )
  })

  test('restore: a group in the trash within the ceiling', ({ assert }) => {
    assert.deepEqual(outcome(policy.restore(manager, null)), notFound)
    assert.deepEqual(
      outcome(policy.restore(manager, group([STORAGES_MANAGE]))),
      ceiling,
    )
    assert.isTrue(outcome(policy.restore(manager, group([USERS_MANAGE]))))
  })
})
