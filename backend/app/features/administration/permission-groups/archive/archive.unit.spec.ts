import { test } from '@japa/runner'

import { KIT_PERMISSION, TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupArchiveUseCase from './archive.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { MemoryUnitOfWork } from '#repositories/unit-of-work/unit-of-work.memory'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { makeWithMemory } from '#tests/container-fixtures'
import { leftOf, rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'
import { SecurityEventFixtures } from '#tests/security-event-fixtures'

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const clock = new ClockFake()
  const useCase = await makeWithMemory(
    AdministrationPermissionGroupArchiveUseCase,
    [
      [PermissionGroupRepository, groups],
      [UnitOfWork, new MemoryUnitOfWork()],
      [ClockContract, clock],
    ],
  )

  return { groups, clock, useCase }
}

/** The resource's codes over the trash base (`_shared.trash.base.ts`): 200, 404 and 409. */
test.group('administration/permission-groups > archive (unit)', (group) => {
  insideHttpContext(group)
  const events = SecurityEventFixtures.capture(group)

  test('a live group goes to the trash at the clock time, and the change is told', async ({
    assert,
  }) => {
    const { groups, clock, useCase } = await setup()
    const target = await Fixtures.group(groups, [KIT_PERMISSION.USERS_MANAGE])

    const archived = rightOf(
      await useCase.archiveBy(Fixtures.owner(), { id: target.id }),
    )

    assert.equal(archived.deletedAt, clock.now().toJSDate().toISOString())
    assert.isNotNull(await groups.findWritable(target.id, TRASHED_MODE.ONLY))
    assert.deepEqual(events(), [
      {
        event: 'permissions_changed',
        groupId: target.id,
        reason: 'group_archived',
      },
    ])
  })

  test('a group already in the trash is the 409 of the resource', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const target = await Fixtures.group(groups, [], { archived: true })

    const refused = leftOf(
      await useCase.archiveBy(Fixtures.owner(), { id: target.id }),
    )

    assert.equal(refused.status, 409)
    assert.equal(refused.code, 'PERMISSION_GROUP_ALREADY_ARCHIVED')
    assert.deepEqual(events(), [])
  })

  test('a system group is the 403 of the resource, even for the platform owner, and stays live', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const system = await Fixtures.group(groups, [], { system: true })

    const refused = leftOf(
      await useCase.archiveBy(Fixtures.owner(), { id: system.id }),
    )

    assert.equal(refused.status, 403)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_SYSTEM')
    assert.isNotNull(await groups.findById(system.id))
    assert.deepEqual(events(), [])
  })

  test('the rule is asked again over the groups the session holds now: its last management group stays', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    // The request was authenticated with the management; meanwhile another archive left the
    // session with this group only.
    const actor = Fixtures.manager([
      KIT_PERMISSION.USERS_MANAGE,
      KIT_PERMISSION.GROUPS_MANAGE,
    ])
    const last = await Fixtures.group(groups, [
      KIT_PERMISSION.USERS_MANAGE,
      KIT_PERMISSION.GROUPS_MANAGE,
    ])
    await groups.assign(actor.id, [last])

    const refused = leftOf(await useCase.archiveBy(actor, { id: last.id }))

    assert.equal(refused.status, 403)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK')
    assert.isNotNull(await groups.findById(last.id))
    assert.deepEqual(events(), [])
  })

  test('a group above what the session`s groups grant now is the 403 of the ceiling', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const actor = Fixtures.manager([
      KIT_PERMISSION.GROUPS_MANAGE,
      KIT_PERMISSION.STORAGES_MANAGE,
    ])
    await groups.assign(actor.id, [
      await Fixtures.group(groups, [KIT_PERMISSION.GROUPS_MANAGE]),
    ])
    const above = await Fixtures.group(groups, [KIT_PERMISSION.STORAGES_MANAGE])

    const refused = leftOf(await useCase.archiveBy(actor, { id: above.id }))

    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_CEILING')
    assert.isNotNull(await groups.findById(above.id))
  })

  test('an id of no group is the 404 of the resource', async ({ assert }) => {
    const { useCase } = await setup()

    const refused = leftOf(
      await useCase.archiveBy(Fixtures.owner(), { id: Fixtures.MISSING_ID }),
    )

    assert.equal(refused.status, 404)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND')
  })
})
