import { test } from '@japa/runner'

import {
  KIT_PERMISSION,
  PERMISSIONS,
  PLATFORM_ROLE,
  type Permission,
} from '@maiyu/shared'

import {
  PermissionGroup,
  type GroupManager,
} from '#domain/permission-group/permission-group.entity'
import { leftOf, rightOf } from '#tests/either-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, AUDIT_LOGS_READ, STORAGES_MANAGE } =
  KIT_PERMISSION

const NOW = new Date('2026-11-29T12:00:00Z')
const MANAGER_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'

let sequence = 0

function group(
  permissions: ReadonlyArray<Permission>,
  overrides: { readonly system?: boolean; readonly deletedAt?: Date } = {},
): PermissionGroup {
  sequence += 1

  return PermissionGroup.restore({
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    slug: `group-${sequence}`,
    name: `Group ${sequence}`,
    description: null,
    system: overrides.system ?? false,
    permissions: [...permissions],
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: overrides.deletedAt ?? null,
  })
}

function manager(permissions: ReadonlyArray<Permission>): GroupManager {
  return { id: MANAGER_ID, platformRole: PLATFORM_ROLE.USER, permissions }
}

const OWNER: GroupManager = {
  id: MANAGER_ID,
  platformRole: PLATFORM_ROLE.OWNER,
  permissions: PERMISSIONS,
}

test.group('domain > permission group > create and edit (unit)', () => {
  test('a new group is live, not the seed`s, and keeps each permission once, sorted', ({
    assert,
  }) => {
    const created = PermissionGroup.create({
      id: '00000000-0000-4000-8000-0000000000aa',
      slug: 'editors',
      name: 'Editores',
      permissions: [USERS_MANAGE, AUDIT_LOGS_READ, USERS_MANAGE],
      now: NOW,
    }).snapshot()

    assert.isFalse(created.system)
    assert.isNull(created.deletedAt)
    assert.isNull(created.description)
    assert.deepEqual(created.permissions, [AUDIT_LOGS_READ, USERS_MANAGE])
  })

  test('the edit replaces the name, the description and the permissions, never the slug', ({
    assert,
  }) => {
    const edited = group([USERS_MANAGE])
    const slug = edited.snapshot().slug

    edited.edit(
      { name: 'Outro', description: 'Quem publica', permissions: [] },
      new Date('2026-11-30T00:00:00Z'),
    )

    assert.deepEqual(
      {
        name: edited.snapshot().name,
        description: edited.snapshot().description,
        permissions: edited.snapshot().permissions,
        slug: edited.snapshot().slug,
      },
      { name: 'Outro', description: 'Quem publica', permissions: [], slug },
    )
  })
})

test.group('domain > permission group > grant ceiling (unit)', () => {
  test('a group whose permissions the manager holds is grantable', ({
    assert,
  }) => {
    const target = group([USERS_MANAGE])

    assert.isTrue(
      target.grantableBy(manager([USERS_MANAGE, GROUPS_MANAGE])).isRight(),
    )
  })

  test('a group with a permission the manager lacks is refused, naming what exceeds', ({
    assert,
  }) => {
    const target = group([USERS_MANAGE, STORAGES_MANAGE, AUDIT_LOGS_READ])

    assert.deepEqual(leftOf(target.grantableBy(manager([USERS_MANAGE]))), {
      code: 'PERMISSION_GROUP_CEILING',
      permissions: [AUDIT_LOGS_READ, STORAGES_MANAGE],
    })
  })

  test('a new group is refused when it would grant a permission the manager lacks', ({
    assert,
  }) => {
    const holder = manager([USERS_MANAGE, GROUPS_MANAGE])

    assert.isTrue(
      PermissionGroup.creatableBy(holder, [
        USERS_MANAGE,
        USERS_MANAGE,
      ]).isRight(),
    )
    assert.isTrue(PermissionGroup.creatableBy(holder, []).isRight())
    assert.deepEqual(
      leftOf(
        PermissionGroup.creatableBy(holder, [USERS_MANAGE, STORAGES_MANAGE]),
      ),
      { code: 'PERMISSION_GROUP_CEILING', permissions: [STORAGES_MANAGE] },
    )
  })

  test('a manager with no permissions list holds nothing', ({ assert }) => {
    const target = group([USERS_MANAGE])

    assert.equal(
      leftOf(
        target.grantableBy({
          id: MANAGER_ID,
          platformRole: PLATFORM_ROLE.USER,
        }),
      ).code,
      'PERMISSION_GROUP_CEILING',
    )
  })

  test('the edit is refused when the group is above the manager, even to take permissions away', ({
    assert,
  }) => {
    const target = group([USERS_MANAGE, STORAGES_MANAGE])

    assert.equal(
      leftOf(
        target.editableBy(
          manager([USERS_MANAGE, GROUPS_MANAGE]),
          { name: 'x', description: null, permissions: [] },
          [],
          null,
        ),
      ).code,
      'PERMISSION_GROUP_CEILING',
    )
  })

  test('the edit is refused when it adds a permission the manager lacks', ({
    assert,
  }) => {
    const target = group([USERS_MANAGE])

    assert.deepEqual(
      leftOf(
        target.editableBy(
          manager([USERS_MANAGE, GROUPS_MANAGE]),
          {
            name: 'x',
            description: null,
            permissions: [USERS_MANAGE, STORAGES_MANAGE],
          },
          [],
          null,
        ),
      ),
      { code: 'PERMISSION_GROUP_CEILING', permissions: [STORAGES_MANAGE] },
    )
  })

  test('the platform owner holds the whole catalog, so nothing is above it', ({
    assert,
  }) => {
    const target = group(PERMISSIONS)

    assert.isTrue(target.grantableBy(OWNER).isRight())
  })
})

test.group('domain > permission group > self lock (unit)', () => {
  test('an edit that takes the management from the manager`s own group is refused', ({
    assert,
  }) => {
    const own = group([USERS_MANAGE, GROUPS_MANAGE])

    assert.deepEqual(
      leftOf(
        own.editableBy(
          manager([USERS_MANAGE, GROUPS_MANAGE]),
          { name: 'x', description: null, permissions: [USERS_MANAGE] },
          [own],
          null,
        ),
      ),
      { code: 'PERMISSION_GROUP_SELF_LOCK', permissions: [GROUPS_MANAGE] },
    )
  })

  test('the same edit passes when another group of the manager still grants it', ({
    assert,
  }) => {
    const own = group([USERS_MANAGE, GROUPS_MANAGE])
    const other = group([GROUPS_MANAGE])

    assert.isTrue(
      own
        .editableBy(
          manager([USERS_MANAGE, GROUPS_MANAGE]),
          { name: 'x', description: null, permissions: [USERS_MANAGE] },
          [own, other],
          null,
        )
        .isRight(),
    )
  })

  test('a group the manager is not in may lose the management', ({
    assert,
  }) => {
    const theirs = group([USERS_MANAGE, GROUPS_MANAGE])
    const own = group([USERS_MANAGE, GROUPS_MANAGE])

    assert.isTrue(
      theirs
        .editableBy(
          manager([USERS_MANAGE, GROUPS_MANAGE]),
          { name: 'x', description: null, permissions: [] },
          [own],
          null,
        )
        .isRight(),
    )
  })

  test('a permission that is not management may leave the manager`s own group', ({
    assert,
  }) => {
    const own = group([USERS_MANAGE, GROUPS_MANAGE, AUDIT_LOGS_READ])

    assert.isTrue(
      own
        .editableBy(
          manager([USERS_MANAGE, GROUPS_MANAGE, AUDIT_LOGS_READ]),
          {
            name: 'x',
            description: null,
            permissions: [USERS_MANAGE, GROUPS_MANAGE],
          },
          [own],
          null,
        )
        .isRight(),
    )
  })

  test('the platform owner never locks itself: its catalog does not come from groups', ({
    assert,
  }) => {
    const own = group([USERS_MANAGE, GROUPS_MANAGE])

    assert.isTrue(
      own
        .editableBy(
          OWNER,
          { name: 'x', description: null, permissions: [] },
          [own],
          null,
        )
        .isRight(),
    )
  })

  test('archiving the only group that grants the management to the manager is refused', ({
    assert,
  }) => {
    const own = group([USERS_MANAGE, GROUPS_MANAGE])

    assert.deepEqual(
      leftOf(own.archivableBy(manager([USERS_MANAGE, GROUPS_MANAGE]), [own])),
      {
        code: 'PERMISSION_GROUP_SELF_LOCK',
        permissions: [GROUPS_MANAGE, USERS_MANAGE],
      },
    )
  })
})

test.group(
  'domain > permission group > capability under the lock (unit)',
  () => {
    test('the capability is what the live groups grant now, not what the request read before', ({
      assert,
    }) => {
      const stale = manager([USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE])
      const held = [
        group([USERS_MANAGE]),
        group([AUDIT_LOGS_READ, USERS_MANAGE]),
        group([GROUPS_MANAGE], { deletedAt: NOW }),
      ]

      assert.deepEqual(PermissionGroup.capability(stale, held), {
        id: MANAGER_ID,
        platformRole: PLATFORM_ROLE.USER,
        permissions: [AUDIT_LOGS_READ, USERS_MANAGE],
      })
    })

    test('a self-lock judged over it sees the management a concurrent change already took', ({
      assert,
    }) => {
      const first = group([GROUPS_MANAGE])
      const second = group([])
      const current = PermissionGroup.capability(manager([GROUPS_MANAGE]), [
        first,
        second,
      ])

      assert.deepEqual(leftOf(first.archivableBy(current, [first, second])), {
        code: 'PERMISSION_GROUP_SELF_LOCK',
        permissions: [GROUPS_MANAGE],
      })
    })

    test('the platform owner keeps the whole catalog whatever its groups', ({
      assert,
    }) => {
      assert.strictEqual(PermissionGroup.capability(OWNER, []), OWNER)
    })
  },
)

test.group('domain > permission group > sign-up group (unit)', () => {
  const SIGN_UP = 'member'

  function signUpGroup(permissions: ReadonlyArray<Permission>) {
    return PermissionGroup.restore({
      id: '00000000-0000-4000-8000-0000000000bb',
      slug: SIGN_UP,
      name: 'Membros',
      description: null,
      system: true,
      permissions,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    })
  }

  test('the sign-up group does not receive the management of groups or accounts, not even from the owner', ({
    assert,
  }) => {
    const target = signUpGroup([AUDIT_LOGS_READ])

    assert.deepEqual(
      leftOf(
        target.editableBy(
          OWNER,
          {
            name: 'x',
            description: null,
            permissions: [AUDIT_LOGS_READ, USERS_MANAGE, GROUPS_MANAGE],
          },
          [],
          SIGN_UP,
        ),
      ),
      {
        code: 'PERMISSION_GROUP_SIGN_UP',
        permissions: [GROUPS_MANAGE, USERS_MANAGE],
      },
    )
  })

  test('any other permission enters the sign-up group, within the ceiling', ({
    assert,
  }) => {
    const target = signUpGroup([])

    assert.isTrue(
      target
        .editableBy(
          OWNER,
          { name: 'x', description: null, permissions: [STORAGES_MANAGE] },
          [],
          SIGN_UP,
        )
        .isRight(),
    )
  })

  test('what the seed already gave it stays: the edit only may not add management', ({
    assert,
  }) => {
    const seeded = signUpGroup([USERS_MANAGE])

    assert.isTrue(
      seeded
        .editableBy(
          OWNER,
          {
            name: 'Outro nome',
            description: null,
            permissions: [USERS_MANAGE],
          },
          [],
          SIGN_UP,
        )
        .isRight(),
    )
    assert.deepEqual(
      leftOf(
        seeded.editableBy(
          OWNER,
          {
            name: 'x',
            description: null,
            permissions: [USERS_MANAGE, GROUPS_MANAGE],
          },
          [],
          SIGN_UP,
        ),
      ).permissions,
      [GROUPS_MANAGE],
    )
  })

  test('another group, or a project with no sign-up group, is not touched by the rule', ({
    assert,
  }) => {
    const other = group([])
    const edit = { name: 'x', description: null, permissions: [GROUPS_MANAGE] }

    assert.isTrue(other.editableBy(OWNER, edit, [], SIGN_UP).isRight())
    assert.isTrue(signUpGroup([]).editableBy(OWNER, edit, [], null).isRight())
  })

  test('a group is not born with the sign-up slug and a management permission', ({
    assert,
  }) => {
    assert.deepEqual(
      leftOf(
        PermissionGroup.bornBy(
          OWNER,
          { slug: SIGN_UP, permissions: [GROUPS_MANAGE, AUDIT_LOGS_READ] },
          SIGN_UP,
        ),
      ),
      { code: 'PERMISSION_GROUP_SIGN_UP', permissions: [GROUPS_MANAGE] },
    )
    assert.isTrue(
      PermissionGroup.bornBy(
        OWNER,
        { slug: SIGN_UP, permissions: [AUDIT_LOGS_READ] },
        SIGN_UP,
      ).isRight(),
    )
    assert.equal(
      leftOf(
        PermissionGroup.bornBy(
          manager([GROUPS_MANAGE]),
          { slug: 'editors', permissions: [STORAGES_MANAGE] },
          SIGN_UP,
        ),
      ).code,
      'PERMISSION_GROUP_CEILING',
    )
  })
})

test.group('domain > permission group > trash (unit)', () => {
  test('a system group is never archived: not by who holds everything, not by the transition', ({
    assert,
  }) => {
    const system = group([USERS_MANAGE], { system: true })

    assert.deepEqual(leftOf(system.archivableBy(OWNER, [])), {
      code: 'PERMISSION_GROUP_SYSTEM',
    })
    assert.deepEqual(leftOf(system.archive(NOW)), {
      code: 'PERMISSION_GROUP_SYSTEM',
    })
    assert.isNull(system.snapshot().deletedAt)
  })

  test('a group above the manager is not archived by it', ({ assert }) => {
    const above = group([STORAGES_MANAGE])

    assert.equal(
      leftOf(above.archivableBy(manager([GROUPS_MANAGE]), [])).code,
      'PERMISSION_GROUP_CEILING',
    )
  })

  test('archive, unarchive and deletable follow the trash, with the group`s own facts', ({
    assert,
  }) => {
    const target = group([])

    assert.equal(
      leftOf(target.unarchive()).code,
      'PERMISSION_GROUP_NOT_ARCHIVED',
    )
    assert.equal(
      leftOf(target.deletable()).code,
      'PERMISSION_GROUP_NOT_ARCHIVED',
    )
    rightOf(target.archive(NOW))
    assert.isTrue(target.archived)
    assert.equal(
      leftOf(target.archive(NOW)).code,
      'PERMISSION_GROUP_ALREADY_ARCHIVED',
    )
    rightOf(target.deletable())
    rightOf(target.unarchive())
    assert.isFalse(target.archived)
  })
})

test.group('domain > permission group > groups of an account (unit)', () => {
  const editors = () => group([AUDIT_LOGS_READ])

  test('giving a group within the ceiling passes', ({ assert }) => {
    const added = editors()

    assert.isTrue(
      PermissionGroup.assignableBy(manager([USERS_MANAGE, AUDIT_LOGS_READ]), {
        userId: 'other',
        current: [],
        next: [added],
      }).isRight(),
    )
  })

  test('giving a group above the manager is refused, naming what exceeds', ({
    assert,
  }) => {
    assert.deepEqual(
      leftOf(
        PermissionGroup.assignableBy(manager([USERS_MANAGE]), {
          userId: 'other',
          current: [],
          next: [editors()],
        }),
      ),
      { code: 'PERMISSION_GROUP_CEILING', permissions: [AUDIT_LOGS_READ] },
    )
  })

  test('taking away a group above the manager is refused too', ({ assert }) => {
    assert.equal(
      leftOf(
        PermissionGroup.assignableBy(manager([USERS_MANAGE]), {
          userId: 'other',
          current: [editors()],
          next: [],
        }),
      ).code,
      'PERMISSION_GROUP_CEILING',
    )
  })

  test('a group above the manager that stays where it is does not block the rest', ({
    assert,
  }) => {
    const above = group([STORAGES_MANAGE])
    const within = group([USERS_MANAGE])

    assert.isTrue(
      PermissionGroup.assignableBy(manager([USERS_MANAGE]), {
        userId: 'other',
        current: [above],
        next: [above, within],
      }).isRight(),
    )
  })

  test('the manager does not take the management from its own account', ({
    assert,
  }) => {
    const admins = group([USERS_MANAGE, GROUPS_MANAGE])
    const plain = group([USERS_MANAGE])

    assert.deepEqual(
      leftOf(
        PermissionGroup.assignableBy(manager([USERS_MANAGE, GROUPS_MANAGE]), {
          userId: MANAGER_ID,
          current: [admins],
          next: [plain],
        }),
      ),
      { code: 'PERMISSION_GROUP_SELF_LOCK', permissions: [GROUPS_MANAGE] },
    )
  })

  test('the manager changes its own groups while the management stays', ({
    assert,
  }) => {
    const admins = group([USERS_MANAGE, GROUPS_MANAGE])
    const twin = group([USERS_MANAGE, GROUPS_MANAGE])

    assert.isTrue(
      PermissionGroup.assignableBy(manager([USERS_MANAGE, GROUPS_MANAGE]), {
        userId: MANAGER_ID,
        current: [admins],
        next: [twin],
      }).isRight(),
    )
  })

  test('an archived group among the next ones grants nothing to the self-lock count', ({
    assert,
  }) => {
    const admins = group([USERS_MANAGE, GROUPS_MANAGE])
    const archived = group([USERS_MANAGE, GROUPS_MANAGE], { deletedAt: NOW })

    assert.equal(
      leftOf(
        PermissionGroup.assignableBy(manager([USERS_MANAGE, GROUPS_MANAGE]), {
          userId: MANAGER_ID,
          current: [admins],
          next: [archived],
        }),
      ).code,
      'PERMISSION_GROUP_SELF_LOCK',
    )
  })
})

test.group('domain > permission group > defaults to grant (unit)', () => {
  test('a default never granted is granted', ({ assert }) => {
    assert.deepEqual(
      PermissionGroup.defaultsToGrant(
        [USERS_MANAGE, GROUPS_MANAGE],
        [USERS_MANAGE],
      ),
      [GROUPS_MANAGE],
    )
  })

  test('a default already granted once is not granted again, even if revoked since', ({
    assert,
  }) => {
    assert.deepEqual(
      PermissionGroup.defaultsToGrant([USERS_MANAGE], [USERS_MANAGE]),
      [],
    )
  })

  test('a default the code dropped is not taken away, and a repeated one goes once', ({
    assert,
  }) => {
    assert.deepEqual(
      PermissionGroup.defaultsToGrant(
        [AUDIT_LOGS_READ, AUDIT_LOGS_READ],
        [USERS_MANAGE],
      ),
      [AUDIT_LOGS_READ],
    )
  })
})

test.group('domain > permission group > sign-up slug (unit)', () => {
  const groups = [
    { slug: 'administrator', permissions: 'all' },
    { slug: 'member', permissions: [AUDIT_LOGS_READ] },
  ] as const

  test('no sign-up group is a sign-up with no group', ({ assert }) => {
    assert.isNull(PermissionGroup.signUpSlug(groups, null))
  })

  test('a group of the list that holds a list of permissions is the sign-up group', ({
    assert,
  }) => {
    assert.equal(PermissionGroup.signUpSlug(groups, 'member'), 'member')
  })

  test('a slug outside the list is refused: the public route joins no group the project did not name', ({
    assert,
  }) => {
    assert.throws(
      () => PermissionGroup.signUpSlug(groups, 'visitor'),
      /SIGN_UP_GROUP "visitor" is not a group of permission-groups\.project\.ts/,
    )
  })

  test('a group that holds the whole catalog is refused: the public route creates no administrator', ({
    assert,
  }) => {
    assert.throws(
      () => PermissionGroup.signUpSlug(groups, 'administrator'),
      /SIGN_UP_GROUP "administrator" holds the whole catalog/,
    )
  })
})
