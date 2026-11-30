import { randomUUID } from 'node:crypto'

import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import {
  KIT_PERMISSION,
  SORT_DIRECTION,
  TRASHED_MODE,
  right,
  type Permission,
} from '@maiyu/shared'

import { PermissionGroupLucidRepository } from './permission-group.lucid.repository.ts'
import { PermissionGroupMemoryRepository } from './permission-group.memory.repository.ts'
import type { PermissionGroupRepository } from './permission-group.repository.ts'

import { UserFactory } from '#database/factories/user.factory'
import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { leftOf, rightOf } from '#tests/either-fixtures'
import { resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, AUDIT_LOGS_READ } = KIT_PERMISSION

const NOW = new Date('2026-11-29T12:00:00.000Z')
const LATER = new Date('2026-11-30T12:00:00.000Z')

/** How each implementation arranges what the contract only reads. */
type Arrangement = {
  readonly repository: PermissionGroupRepository
  /** An account the groups are given to: a row in Postgres, an id in memory. */
  readonly account: () => Promise<string>
}

/**
 * The same contract in both implementations (`_standards/domain.md` §5.4), so the unit specs of the
 * groups' use cases, which run on the memory one, do not pass against a lying double. Postgres
 * starts from no group (the seed's `administrator` would enter the listings).
 */
const IMPLEMENTATIONS = {
  lucid: async (): Promise<Arrangement> => {
    await PermissionFixtures.clear()

    return {
      repository: await app.container.make(PermissionGroupLucidRepository),
      account: async () => (await UserFactory.create()).id,
    }
  },
  memory: async (): Promise<Arrangement> => ({
    repository: await app.container.make(PermissionGroupMemoryRepository),
    account: () => Promise.resolve(randomUUID()),
  }),
} satisfies Record<string, () => Promise<Arrangement>>

function make(
  slug: string,
  permissions: ReadonlyArray<Permission> = [],
  name: string = slug,
): PermissionGroup {
  return PermissionGroup.create({
    id: randomUUID(),
    slug,
    name,
    permissions,
    now: NOW,
  })
}

async function stored(
  repository: PermissionGroupRepository,
  slug: string,
  permissions: ReadonlyArray<Permission> = [],
  name: string = slug,
): Promise<PermissionGroup> {
  const group = make(slug, permissions, name)
  rightOf(await repository.save(group))

  return group
}

async function archived(
  repository: PermissionGroupRepository,
  slug: string,
  permissions: ReadonlyArray<Permission> = [],
): Promise<PermissionGroup> {
  const group = await stored(repository, slug, permissions)
  rightOf(group.archive(LATER))
  rightOf(await repository.save(group))

  return group
}

/** Outside a unit of work the lock would protect nothing: only Postgres can tell, and it throws. */
test.group('PermissionGroupRepository (lucid) > lock', (group) => {
  group.each.setup(() => resetDatabase())

  test('lockForChange outside a unit of work is a defect', async ({
    assert,
  }) => {
    const { repository } = await IMPLEMENTATIONS.lucid()

    await assert.rejects(
      async () => repository.lockForChange(),
      'Permission changes require a transaction',
    )
  })
})

for (const [name, arrange] of Object.entries(IMPLEMENTATIONS)) {
  test.group(`PermissionGroupRepository (${name})`, (group) => {
    group.each.setup(() => resetDatabase())

    test('a saved group is read back whole, with its permissions sorted', async ({
      assert,
    }) => {
      const { repository } = await arrange()
      const created = PermissionGroup.create({
        id: randomUUID(),
        slug: 'spec-editors',
        name: 'Editores',
        description: 'Quem publica',
        permissions: [USERS_MANAGE, AUDIT_LOGS_READ],
        now: NOW,
      })

      rightOf(await repository.save(created))
      const read = (await repository.findById(created.id))?.snapshot()

      assert.deepEqual(
        {
          id: read?.id,
          slug: read?.slug,
          name: read?.name,
          description: read?.description,
          system: read?.system,
          permissions: read?.permissions,
          createdAt: read?.createdAt.toISOString(),
          deletedAt: read?.deletedAt,
        },
        {
          id: created.id,
          slug: 'spec-editors',
          name: 'Editores',
          description: 'Quem publica',
          system: false,
          permissions: [AUDIT_LOGS_READ, USERS_MANAGE],
          createdAt: NOW.toISOString(),
          deletedAt: null,
        },
      )
    })

    test('saving again replaces the name, the description and the grants', async ({
      assert,
    }) => {
      const { repository } = await arrange()
      const edited = await stored(repository, 'spec-editors', [
        USERS_MANAGE,
        AUDIT_LOGS_READ,
      ])

      edited.edit(
        { name: 'Outro', description: null, permissions: [GROUPS_MANAGE] },
        LATER,
      )
      rightOf(await repository.save(edited))
      const read = (await repository.findById(edited.id))?.snapshot()

      assert.equal(read?.name, 'Outro')
      assert.deepEqual(read?.permissions, [GROUPS_MANAGE])
      assert.equal(read?.updatedAt?.toISOString(), LATER.toISOString())
    })

    test('an archived group is absent from findById and reached by findWritable', async ({
      assert,
    }) => {
      const { repository } = await arrange()
      const gone = await archived(repository, 'spec-gone', [USERS_MANAGE])

      assert.isNull(await repository.findById(gone.id))
      const read = await repository.findWritable(gone.id, TRASHED_MODE.ONLY)
      assert.equal(
        read?.snapshot().deletedAt?.toISOString(),
        LATER.toISOString(),
      )
      assert.deepEqual(read?.snapshot().permissions, [USERS_MANAGE])
    })

    test('the slug of another live group is refused and nothing is written', async ({
      assert,
    }) => {
      const { repository } = await arrange()
      await stored(repository, 'spec-taken')
      const second = make('spec-taken', [USERS_MANAGE])

      const refused = await repository.save(second)

      assert.deepEqual(leftOf(refused), { code: 'PERMISSION_GROUP_SLUG_TAKEN' })
      assert.isNull(await repository.findWritable(second.id, TRASHED_MODE.WITH))
    })

    test('an archived group frees its slug, and does not come back over a live one', async ({
      assert,
    }) => {
      const { repository } = await arrange()
      const old = await archived(repository, 'spec-reused')
      await stored(repository, 'spec-reused')

      rightOf(old.unarchive())
      const refused = await repository.save(old)

      assert.deepEqual(leftOf(refused), { code: 'PERMISSION_GROUP_SLUG_TAKEN' })
      const read = await repository.findWritable(old.id, TRASHED_MODE.WITH)
      assert.isNotNull(read?.snapshot().deletedAt)
    })

    test('the listing searches the name and the slug, sorts, and cuts the trash', async ({
      assert,
    }) => {
      const { repository } = await arrange()
      await stored(repository, 'spec-b', [], 'Beta editores')
      await stored(repository, 'spec-a', [USERS_MANAGE], 'Alfa')
      await stored(repository, 'spec-editores-c', [], 'Gama')
      await archived(repository, 'spec-editores-old')
      const criteria = {
        page: 1,
        perPage: 10,
        sort: 'name',
        direction: SORT_DIRECTION.ASC,
      } as const

      const all = await repository.paginate(criteria)
      const found = await repository.paginate({
        ...criteria,
        search: 'EDITORES',
      })
      const trash = await repository.paginate({
        ...criteria,
        trashed: TRASHED_MODE.ONLY,
      })

      assert.deepEqual(
        all.data.map((item) => item.snapshot().name),
        ['Alfa', 'Beta editores', 'Gama'],
      )
      assert.deepEqual(all.data[0]?.snapshot().permissions, [USERS_MANAGE])
      assert.equal(all.meta.total, 3)
      assert.deepEqual(
        found.data.map((item) => item.snapshot().slug),
        ['spec-b', 'spec-editores-c'],
      )
      assert.deepEqual(
        trash.data.map((item) => item.snapshot().slug),
        ['spec-editores-old'],
      )
    })

    test('findManyWritable reads the live groups among the ids', async ({
      assert,
    }) => {
      const { repository } = await arrange()
      const live = await stored(repository, 'spec-live', [USERS_MANAGE])
      const gone = await archived(repository, 'spec-gone')

      const read = await repository.findManyWritable([
        live.id,
        gone.id,
        randomUUID(),
      ])

      assert.deepEqual(
        read.map((item) => item.id),
        [live.id],
      )
      assert.deepEqual(read[0]?.snapshot().permissions, [USERS_MANAGE])
      assert.deepEqual(await repository.findManyWritable([]), [])
    })

    test('assign makes the live groups of the account exactly the given ones, by name', async ({
      assert,
    }) => {
      const { repository, account } = await arrange()
      const user = await account()
      const other = await account()
      const beta = await stored(repository, 'spec-beta', [USERS_MANAGE], 'Beta')
      const alfa = await stored(repository, 'spec-alfa', [], 'Alfa')
      const gama = await stored(repository, 'spec-gama', [], 'Gama')

      await repository.assign(user, [beta, alfa])
      await repository.assign(user, [beta, alfa])
      await repository.assign(other, [gama])
      const first = await repository.heldBy(user)
      await repository.assign(user, [gama])
      const second = await repository.heldBy(user)
      await repository.assign(user, [])

      assert.deepEqual(
        first.map((item) => item.snapshot().name),
        ['Alfa', 'Beta'],
      )
      assert.deepEqual(first[1]?.snapshot().permissions, [USERS_MANAGE])
      assert.deepEqual(
        second.map((item) => item.id),
        [gama.id],
      )
      assert.deepEqual(await repository.heldBy(user), [])
      assert.lengthOf(await repository.heldBy(other), 1)
    })

    test('an archived group is not held, and its membership survives another assign', async ({
      assert,
    }) => {
      const { repository, account } = await arrange()
      const user = await account()
      const kept = await stored(repository, 'spec-kept')
      const paused = await stored(repository, 'spec-paused')
      await repository.assign(user, [kept, paused])
      rightOf(paused.archive(LATER))
      rightOf(await repository.save(paused))

      const held = await repository.heldBy(user)
      await repository.assign(user, [])
      rightOf(paused.unarchive())
      rightOf(await repository.save(paused))

      assert.deepEqual(
        held.map((item) => item.id),
        [kept.id],
      )
      assert.deepEqual(
        (await repository.heldBy(user)).map((item) => item.id),
        [paused.id],
      )
    })

    test('lockForChange is taken, and taken again, inside a unit of work', async ({
      assert,
    }) => {
      const { repository, account } = await arrange()
      const user = await account()
      const unitOfWork = await app.container.make(UnitOfWork)

      const done = await unitOfWork.run(async () => {
        await repository.lockForChange()
        await repository.lockForChange()

        return right(await repository.heldBy(user))
      })

      assert.deepEqual(rightOf(done), [])
    })

    test('delete removes the group and its memberships, and says when no row went', async ({
      assert,
    }) => {
      const { repository, account } = await arrange()
      const user = await account()
      const gone = await stored(repository, 'spec-gone', [USERS_MANAGE])
      await repository.assign(user, [gone])

      assert.isTrue(await repository.delete(gone))
      assert.isFalse(await repository.delete(gone))
      assert.isNull(await repository.findWritable(gone.id, TRASHED_MODE.WITH))
      assert.deepEqual(await repository.heldBy(user), [])
    })
  })
}
