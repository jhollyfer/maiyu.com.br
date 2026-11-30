import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import {
  KIT_PERMISSION,
  PERMISSIONS,
  PLATFORM_ROLE,
  type Permission,
} from '@maiyu/shared'

import { PermissionLucidRepository } from './permission.lucid.repository.ts'
import { PermissionMemoryRepository } from './permission.memory.repository.ts'
import type { PermissionRepository } from './permission.repository.ts'

import { SignUpGroupConfig } from '#database/data/permission-groups'
import { UserFactory } from '#database/factories/user.factory'
import { resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, AUDIT_LOGS_READ } = KIT_PERMISSION

/** How each implementation arranges what the contract only reads. */
type Arrangement = {
  readonly repository: PermissionRepository
  account(email: string, deleted?: boolean): Promise<string>
  group(permissions: ReadonlyArray<Permission>, slug?: string): Promise<string>
  join(userId: string, groupId: string): Promise<void>
  archive(groupId: string): Promise<void>
  isOwner(email: string): Promise<boolean>
  /**
   * Removes every group, the seed's included: `administrator` grants the whole catalog in Postgres,
   * and a test that names a slug starts from no group, so no slug of the project's list
   * (`permission-groups.project.ts`) can hold it. The names carry `spec-` besides.
   */
  clear(): Promise<void>
}

/**
 * The same contract in both implementations (`_standards/domain.md` §5.4), so the seed's unit test,
 * which runs on the memory one, does not pass against a lying double. The catalog is the seed's in
 * Postgres (`resetDatabase()` runs it) and the same list in memory. The sign-up group is the spec's,
 * never the project's (`permission-groups.project.ts`): none, unless the test hands one.
 */
const NO_SIGN_UP = new SignUpGroupConfig(null, [])

/** The spec's own list: a group anyone may be born in, and the one that holds the whole catalog. */
const SIGN_UP_GROUPS = [
  { slug: 'spec-sign-up', name: 'Spec sign-up', permissions: [USERS_MANAGE] },
  { slug: 'spec-everything', name: 'Spec everything', permissions: 'all' },
] as const

const IMPLEMENTATIONS = {
  lucid: async (signUp = NO_SIGN_UP): Promise<Arrangement> => ({
    // The transaction context comes from the container; the sign-up group is the spec's.
    repository: await app.container.make(PermissionLucidRepository, [
      undefined,
      signUp,
    ]),
    account: async (email, deleted = false) => {
      const user = await UserFactory.merge({ email }).create()
      if (deleted) await user.merge({ deletedAt: DateTime.now() }).save()
      return user.id
    },
    group: (permissions, slug) => PermissionFixtures.group(permissions, slug),
    join: (userId, groupId) => PermissionFixtures.join(userId, groupId),
    archive: (groupId) => PermissionFixtures.archive(groupId),
    clear: () => PermissionFixtures.clear(),
    isOwner: async (email) => {
      const row: unknown = await db
        .from('users')
        .where('email', email.toLowerCase())
        .where('platform_role', PLATFORM_ROLE.OWNER)
        .first()
      return row !== null && row !== undefined
    },
  }),
  memory: async (signUp = NO_SIGN_UP): Promise<Arrangement> => {
    const repository = await app.container.make(PermissionMemoryRepository, [
      signUp,
    ])
    await repository.syncCatalog(PERMISSIONS)
    let accounts = 0
    return {
      repository,
      account: (email, deleted = false) => {
        repository.withAccount(email, { deleted })
        accounts += 1
        return Promise.resolve(`user-${accounts}`)
      },
      group: (permissions, slug = 'spec') =>
        Promise.resolve(repository.withGroup({ slug, permissions })),
      join: (userId, groupId) => {
        repository.join(userId, groupId)
        return Promise.resolve()
      },
      archive: (groupId) => {
        repository.archive(groupId)
        return Promise.resolve()
      },
      isOwner: (email) => Promise.resolve(repository.isOwner(email)),
      clear: () => Promise.resolve(),
    }
  },
} satisfies Record<string, (signUp?: SignUpGroupConfig) => Promise<Arrangement>>

for (const [name, make] of Object.entries(IMPLEMENTATIONS)) {
  test.group(`PermissionRepository (${name})`, (group) => {
    group.each.setup(() => resetDatabase())

    test('slugsOf is the union of the live groups, sorted, each once', async ({
      assert,
    }) => {
      const arrange = await make()
      const userId = await arrange.account('ana@mail.com')
      await arrange.join(
        userId,
        await arrange.group([USERS_MANAGE, GROUPS_MANAGE]),
      )
      await arrange.join(userId, await arrange.group([USERS_MANAGE]))
      const archived = await arrange.group([AUDIT_LOGS_READ])
      await arrange.join(userId, archived)
      await arrange.archive(archived)

      assert.deepEqual(await arrange.repository.slugsOf(userId), [
        GROUPS_MANAGE,
        USERS_MANAGE,
      ])
    })

    test('slugsOf of an account with no group is empty', async ({ assert }) => {
      const arrange = await make()
      const userId = await arrange.account('ana@mail.com')

      assert.deepEqual(await arrange.repository.slugsOf(userId), [])
    })

    test('a system group is created with its defaults and receives a new one once', async ({
      assert,
    }) => {
      const arrange = await make()
      const { repository } = arrange
      await arrange.clear()

      await repository.createSystemGroup({
        slug: 'spec-editor',
        name: 'Spec editor',
        permissions: [USERS_MANAGE],
      })
      const created = await repository.groupBySlug('spec-editor')
      assert.deepEqual(
        {
          system: created?.system,
          grantedByDefault: created?.grantedByDefault,
        },
        { system: true, grantedByDefault: [USERS_MANAGE] },
      )

      await repository.grantDefaults(created?.id ?? '', [GROUPS_MANAGE])
      await repository.grantDefaults(created?.id ?? '', [GROUPS_MANAGE])

      assert.deepEqual(
        (await repository.groupBySlug('spec-editor'))?.grantedByDefault,
        [GROUPS_MANAGE, USERS_MANAGE],
      )
    })

    test('groupBySlug is the live group only: an archived one frees its slug', async ({
      assert,
    }) => {
      const arrange = await make()
      await arrange.clear()
      const archived = await arrange.group([], 'spec-auditor')
      await arrange.archive(archived)

      assert.isNull(await arrange.repository.groupBySlug('spec-nobody'))
      assert.isNull(await arrange.repository.groupBySlug('spec-auditor'))

      await arrange.repository.createSystemGroup({
        slug: 'spec-auditor',
        name: 'Spec auditor',
        permissions: [],
      })
      const live = await arrange.repository.groupBySlug('spec-auditor')
      assert.isNotNull(live)
      assert.notEqual(live?.id, archived)
      assert.isTrue(live?.system ?? false)
    })

    test('the catalog drops a slug no group grants, and refuses one still granted', async ({
      assert,
    }) => {
      const arrange = await make()
      const { repository } = arrange
      await arrange.clear()
      await repository.createSystemGroup({
        slug: 'spec-auditor',
        name: 'Spec auditor',
        permissions: [AUDIT_LOGS_READ],
      })

      await assert.rejects(
        () => repository.syncCatalog([USERS_MANAGE]),
        /still granted by a group: AUDIT_LOGS_READ/,
      )

      await repository.syncCatalog([USERS_MANAGE, AUDIT_LOGS_READ])
      await assert.rejects(() =>
        repository.createSystemGroup({
          slug: 'spec-manager',
          name: 'Spec manager',
          permissions: [GROUPS_MANAGE],
        }),
      )
    })

    test('joinSignUpGroup puts the account in the sign-up group of the project and in no other, once', async ({
      assert,
    }) => {
      const arrange = await make(
        new SignUpGroupConfig('spec-sign-up', SIGN_UP_GROUPS),
      )
      await arrange.clear()
      const userId = await arrange.account('ana@mail.com')
      await arrange.repository.createSystemGroup({
        slug: 'spec-sign-up',
        name: 'Spec sign-up',
        permissions: [USERS_MANAGE],
      })
      await arrange.group([GROUPS_MANAGE], 'spec-other')
      await arrange.group([AUDIT_LOGS_READ], 'spec-everything')

      await arrange.repository.joinSignUpGroup(userId)
      await arrange.repository.joinSignUpGroup(userId)

      assert.deepEqual(await arrange.repository.slugsOf(userId), [USERS_MANAGE])
    })

    test('joinSignUpGroup refuses a live group of the client that took the sign-up slug: only the group of the seed receives accounts', async ({
      assert,
    }) => {
      const arrange = await make(
        new SignUpGroupConfig('spec-sign-up', SIGN_UP_GROUPS),
      )
      await arrange.clear()
      const userId = await arrange.account('ana@mail.com')
      await arrange.group([USERS_MANAGE, GROUPS_MANAGE], 'spec-sign-up')

      await assert.rejects(
        () => arrange.repository.joinSignUpGroup(userId),
        /no live system permission group has the slug spec-sign-up/,
      )
      assert.deepEqual(await arrange.repository.slugsOf(userId), [])
    })

    test('joinSignUpGroup writes nothing when the project has no sign-up group', async ({
      assert,
    }) => {
      const arrange = await make()
      await arrange.clear()
      const userId = await arrange.account('ana@mail.com')
      await arrange.group([USERS_MANAGE], 'spec-sign-up')

      await arrange.repository.joinSignUpGroup(userId)

      assert.deepEqual(await arrange.repository.slugsOf(userId), [])
    })

    test('joinSignUpGroup refuses a sign-up group that holds the whole catalog or is outside the list, even with a live group of that slug', async ({
      assert,
    }) => {
      const everything = await make(
        new SignUpGroupConfig('spec-everything', SIGN_UP_GROUPS),
      )
      await everything.clear()
      const first = await everything.account('ana@mail.com')
      await everything.group([AUDIT_LOGS_READ], 'spec-everything')
      await assert.rejects(
        () => everything.repository.joinSignUpGroup(first),
        /SIGN_UP_GROUP "spec-everything" holds the whole catalog/,
      )
      assert.deepEqual(await everything.repository.slugsOf(first), [])

      const stranger = await make(
        new SignUpGroupConfig('spec-other', SIGN_UP_GROUPS),
      )
      const second = await stranger.account('bia@mail.com')
      await stranger.group([GROUPS_MANAGE], 'spec-other')
      await assert.rejects(
        () => stranger.repository.joinSignUpGroup(second),
        /SIGN_UP_GROUP "spec-other" is not a group of permission-groups\.project\.ts/,
      )
      assert.deepEqual(await stranger.repository.slugsOf(second), [])
    })

    test('joinSignUpGroup refuses when the system group of the sign-up slug is archived or missing, and the account joins nothing', async ({
      assert,
    }) => {
      const arrange = await make(
        new SignUpGroupConfig('spec-sign-up', SIGN_UP_GROUPS),
      )
      await arrange.clear()
      const userId = await arrange.account('ana@mail.com')

      await assert.rejects(
        () => arrange.repository.joinSignUpGroup(userId),
        /no live system permission group has the slug spec-sign-up/,
      )

      await arrange.repository.createSystemGroup({
        slug: 'spec-sign-up',
        name: 'Spec sign-up',
        permissions: [USERS_MANAGE],
      })
      const created = await arrange.repository.groupBySlug('spec-sign-up')
      await arrange.archive(created?.id ?? '')

      await assert.rejects(
        () => arrange.repository.joinSignUpGroup(userId),
        /no live system permission group has the slug spec-sign-up/,
      )
      assert.deepEqual(await arrange.repository.slugsOf(userId), [])
    })

    test('grantOwner reaches the live account by e-mail in any case, and nothing else', async ({
      assert,
    }) => {
      const arrange = await make()
      await arrange.account('owner@mail.com')
      await arrange.account('gone@mail.com', true)

      assert.isTrue(await arrange.repository.grantOwner('OWNER@mail.com'))
      assert.isFalse(await arrange.repository.grantOwner('gone@mail.com'))
      assert.isFalse(await arrange.repository.grantOwner('nobody@mail.com'))

      assert.isTrue(await arrange.isOwner('owner@mail.com'))
      assert.isFalse(await arrange.isOwner('gone@mail.com'))
    })
  })
}
