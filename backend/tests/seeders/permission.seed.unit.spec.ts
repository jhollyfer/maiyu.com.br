import { test } from '@japa/runner'

import { KIT_PERMISSION, type Permission } from '@maiyu/shared'

import type { SeedPermissionGroup } from '#database/data/permission-groups'
import { PermissionSeed } from '#database/permissions/permission-seed'
import { PermissionMemoryRepository } from '#repositories/permission/permission.memory.repository'

const { USERS_MANAGE, GROUPS_MANAGE, AUDIT_LOGS_READ, STORAGES_MANAGE } =
  KIT_PERMISSION

/** The kit's catalog alone: the project's slugs are the product's and never quoted here (#416). */
const CATALOG: ReadonlyArray<Permission> = Object.values(KIT_PERMISSION)

/**
 * The seed's logic (`database/permissions/permission-seed.ts`) over the memory repository: the
 * catalog follows the code, and `grantedByDefault` makes a new default arrive once and a revoked one
 * stay revoked (from lowcodejs `ensureSystemGroups`). The groups are the spec's, not the project's
 * list, so a project that changes its groups does not break it.
 */
class SeedRun {
  readonly repository = new PermissionMemoryRepository()
  private readonly seed = new PermissionSeed(this.repository)

  run(
    groups: ReadonlyArray<SeedPermissionGroup>,
    catalog: ReadonlyArray<Permission> = CATALOG,
    signUpGroup: string | null = null,
  ) {
    return this.seed.run(catalog, groups, signUpGroup)
  }
}

test.group('seeders > permission (unit)', () => {
  test('on an empty database, the catalog is the code and each group starts with its defaults', async ({
    assert,
  }) => {
    const seed = new SeedRun()

    await seed.run([
      { slug: 'administrator', name: 'Administrator', permissions: 'all' },
      { slug: 'auditor', name: 'Auditor', permissions: [AUDIT_LOGS_READ] },
    ])

    assert.deepEqual(seed.repository.catalog(), [...CATALOG].toSorted())
    assert.deepEqual(seed.repository.group('administrator'), {
      system: true,
      permissions: [...CATALOG].toSorted(),
      grantedByDefault: [...CATALOG].toSorted(),
    })
    assert.deepEqual(seed.repository.group('auditor'), {
      system: true,
      permissions: [AUDIT_LOGS_READ],
      grantedByDefault: [AUDIT_LOGS_READ],
    })
  })

  test('a second run changes nothing and creates no second group', async ({
    assert,
  }) => {
    const seed = new SeedRun()
    const groups = [
      { slug: 'editor', name: 'Editor', permissions: [STORAGES_MANAGE] },
    ]

    await seed.run(groups)
    const first = seed.repository.group('editor')
    await seed.run(groups)

    assert.deepEqual(seed.repository.group('editor'), first)
    assert.equal(seed.repository.groupCount('editor'), 1)
  })

  test('a permission the administrator revoked does not come back on the next run', async ({
    assert,
  }) => {
    const seed = new SeedRun()
    const groups = [
      {
        slug: 'editor',
        name: 'Editor',
        permissions: [STORAGES_MANAGE, AUDIT_LOGS_READ],
      },
    ]
    await seed.run(groups)
    const editor = await seed.repository.groupBySlug('editor')
    assert.isNotNull(editor)
    seed.repository.revoke(editor?.id ?? '', STORAGES_MANAGE)

    await seed.run(groups)

    assert.deepEqual(seed.repository.group('editor')?.permissions, [
      AUDIT_LOGS_READ,
    ])
  })

  test('a new default reaches the existing group once, and once revoked stays revoked', async ({
    assert,
  }) => {
    const seed = new SeedRun()
    await seed.run([
      { slug: 'manager', name: 'Manager', permissions: [USERS_MANAGE] },
    ])
    const grown = [
      {
        slug: 'manager',
        name: 'Manager',
        permissions: [USERS_MANAGE, GROUPS_MANAGE],
      },
    ]

    await seed.run(grown)
    assert.deepEqual(seed.repository.group('manager'), {
      system: true,
      permissions: [GROUPS_MANAGE, USERS_MANAGE],
      grantedByDefault: [GROUPS_MANAGE, USERS_MANAGE],
    })

    const manager = await seed.repository.groupBySlug('manager')
    seed.repository.revoke(manager?.id ?? '', GROUPS_MANAGE)
    await seed.run(grown)

    assert.deepEqual(seed.repository.group('manager')?.permissions, [
      USERS_MANAGE,
    ])
  })

  test('a group with the slug that the seed did not create is left alone and reported', async ({
    assert,
  }) => {
    const seed = new SeedRun()
    await seed.repository.syncCatalog(CATALOG)
    seed.repository.withGroup({ slug: 'editor', permissions: [] })

    const report = await seed.run([
      { slug: 'editor', name: 'Editor', permissions: [STORAGES_MANAGE] },
    ])

    assert.deepEqual(report.skipped, ['editor'])
    assert.deepEqual(seed.repository.group('editor'), {
      system: false,
      permissions: [],
      grantedByDefault: [],
    })
  })

  test('an archived system group does not hold the slug: the seed creates the live one and leaves it alone', async ({
    assert,
  }) => {
    const seed = new SeedRun()
    await seed.repository.syncCatalog(CATALOG)
    const archived = seed.repository.withGroup({
      slug: 'editor',
      system: true,
      permissions: [AUDIT_LOGS_READ],
      grantedByDefault: [AUDIT_LOGS_READ],
      archived: true,
    })

    const report = await seed.run([
      { slug: 'editor', name: 'Editor', permissions: [STORAGES_MANAGE] },
    ])

    assert.deepEqual(report.skipped, [])
    assert.deepEqual(seed.repository.group('editor'), {
      system: true,
      permissions: [STORAGES_MANAGE],
      grantedByDefault: [STORAGES_MANAGE],
    })
    assert.deepEqual(seed.repository.grantsOf(archived), [AUDIT_LOGS_READ])
    assert.equal(seed.repository.groupCount('editor'), 2)
  })

  test('an archived group of the client does not hold the slug either: the live system group is created, not skipped', async ({
    assert,
  }) => {
    const seed = new SeedRun()
    await seed.repository.syncCatalog(CATALOG)
    const archived = seed.repository.withGroup({
      slug: 'editor',
      permissions: [AUDIT_LOGS_READ],
      archived: true,
    })
    const groups = [
      { slug: 'editor', name: 'Editor', permissions: [STORAGES_MANAGE] },
    ]

    const report = await seed.run(groups)
    await seed.run(groups)

    assert.deepEqual(report.skipped, [])
    assert.deepEqual(seed.repository.group('editor'), {
      system: true,
      permissions: [STORAGES_MANAGE],
      grantedByDefault: [STORAGES_MANAGE],
    })
    assert.deepEqual(seed.repository.grantsOf(archived), [AUDIT_LOGS_READ])
    assert.equal(seed.repository.groupCount('editor'), 2)
  })

  test('the sign-up group is a group of the list that holds a list of permissions, or the seed refuses before writing', async ({
    assert,
  }) => {
    const groups: ReadonlyArray<SeedPermissionGroup> = [
      { slug: 'administrator', name: 'Administrator', permissions: 'all' },
      { slug: 'member', name: 'Member', permissions: [AUDIT_LOGS_READ] },
    ]

    const stranger = new SeedRun()
    await assert.rejects(
      () => stranger.run(groups, CATALOG, 'visitor'),
      /SIGN_UP_GROUP "visitor" is not a group of permission-groups\.project\.ts/,
    )
    assert.deepEqual(stranger.repository.catalog(), [])

    const everything = new SeedRun()
    await assert.rejects(
      () => everything.run(groups, CATALOG, 'administrator'),
      /SIGN_UP_GROUP "administrator" holds the whole catalog/,
    )
    assert.deepEqual(everything.repository.catalog(), [])

    const accepted = new SeedRun()
    await accepted.run(groups, CATALOG, 'member')
    await accepted.run(groups, CATALOG, null)
    assert.deepEqual(accepted.repository.group('member')?.permissions, [
      AUDIT_LOGS_READ,
    ])
  })

  test('a slug the code dropped leaves the catalog, unless a group still grants it', async ({
    assert,
  }) => {
    const free = new SeedRun()
    await free.run([])
    await free.run([], [USERS_MANAGE])
    assert.deepEqual(free.repository.catalog(), [USERS_MANAGE])

    const held = new SeedRun()
    await held.run([
      { slug: 'auditor', name: 'Auditor', permissions: [AUDIT_LOGS_READ] },
    ])
    await assert.rejects(
      () => held.run([], [USERS_MANAGE]),
      /still granted by a group: AUDIT_LOGS_READ/,
    )
    assert.deepEqual(held.repository.catalog(), [...CATALOG].toSorted())
  })
})
