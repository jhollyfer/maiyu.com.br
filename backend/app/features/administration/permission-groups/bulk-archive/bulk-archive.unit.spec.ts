import { test } from '@japa/runner'

import { KIT_PERMISSION, TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupBulkArchiveUseCase from './bulk-archive.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { MemoryUnitOfWork } from '#repositories/unit-of-work/unit-of-work.memory'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'
import { SecurityEventFixtures } from '#tests/security-event-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const useCase = await makeWithMemory(
    AdministrationPermissionGroupBulkArchiveUseCase,
    [
      [PermissionGroupRepository, groups],
      [UnitOfWork, new MemoryUnitOfWork()],
      [ClockContract, new ClockFake()],
    ],
  )

  return { groups, useCase }
}

/** The batch skips, one by one, what the single archive would refuse, and never refuses whole. */
test.group(
  'administration/permission-groups > bulk-archive (unit)',
  (group) => {
    insideHttpContext(group)
    const events = SecurityEventFixtures.capture(group)

    test('"select all" skips the system group, the group above the session and the one that gives it the management', async ({
      assert,
    }) => {
      const { groups, useCase } = await setup()
      const actor = Fixtures.manager([USERS_MANAGE, GROUPS_MANAGE])
      const own = await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE])
      await groups.assign(actor.id, [own])
      const system = await Fixtures.group(groups, [USERS_MANAGE], {
        system: true,
      })
      const above = await Fixtures.group(groups, [STORAGES_MANAGE])
      const gone = await Fixtures.group(groups, [], { archived: true })
      const plain = await Fixtures.group(groups, [USERS_MANAGE])

      const result = rightOf(
        await useCase.execute({
          actor,
          ids: [
            own.id,
            system.id,
            above.id,
            gone.id,
            plain.id,
            plain.id,
            Fixtures.MISSING_ID,
          ],
        }),
      )

      assert.deepEqual(result, { modified: 1 })
      assert.isNotNull(await groups.findWritable(plain.id, TRASHED_MODE.ONLY))
      for (const kept of [own, system, above])
        assert.isNotNull(await groups.findById(kept.id))
      assert.deepEqual(events(), [
        {
          event: 'permissions_changed',
          groupId: plain.id,
          reason: 'group_archived',
        },
      ])
    })

    test('of two groups that both give the session its management, the first goes and the second stays', async ({
      assert,
    }) => {
      const { groups, useCase } = await setup()
      const actor = Fixtures.manager([USERS_MANAGE, GROUPS_MANAGE])
      const first = await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE])
      const second = await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE])
      await groups.assign(actor.id, [first, second])

      const result = rightOf(
        await useCase.execute({ actor, ids: [second.id, first.id] }),
      )

      assert.deepEqual(result, { modified: 1 })
      assert.isNotNull(await groups.findWritable(second.id, TRASHED_MODE.ONLY))
      assert.isNotNull(await groups.findById(first.id))
    })

    test('the platform owner archives the groups it is in, never a system one', async ({
      assert,
    }) => {
      const { groups, useCase } = await setup()
      const actor = Fixtures.owner()
      const own = await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE])
      await groups.assign(actor.id, [own])
      const system = await Fixtures.group(groups, [], { system: true })

      const result = rightOf(
        await useCase.execute({ actor, ids: [own.id, system.id] }),
      )

      assert.deepEqual(result, { modified: 1 })
      assert.isNotNull(await groups.findById(system.id))
    })
  },
)
