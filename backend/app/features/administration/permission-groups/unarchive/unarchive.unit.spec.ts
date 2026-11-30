import { test } from '@japa/runner'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupUnarchiveUseCase from './unarchive.use-case.ts'

import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { makeWithMemory } from '#tests/container-fixtures'
import { leftOf, rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'
import { SecurityEventFixtures } from '#tests/security-event-fixtures'

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const useCase = await makeWithMemory(
    AdministrationPermissionGroupUnarchiveUseCase,
    [
      [PermissionGroupRepository, groups],
      [ClockContract, new ClockFake()],
    ],
  )

  return { groups, useCase }
}

/** The resource's codes over the trash base, plus the slug a live group took meanwhile. */
test.group('administration/permission-groups > unarchive (unit)', (group) => {
  insideHttpContext(group)
  const events = SecurityEventFixtures.capture(group)

  test('a group in the trash comes back live, and the change is told', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const target = await Fixtures.group(groups, [], { archived: true })

    const restored = rightOf(await useCase.execute({ id: target.id }))

    assert.isNull(restored.deletedAt)
    assert.isNotNull(await groups.findById(target.id))
    assert.deepEqual(events(), [
      {
        event: 'permissions_changed',
        groupId: target.id,
        reason: 'group_restored',
      },
    ])
  })

  test('a live group is the 409 of the resource', async ({ assert }) => {
    const { groups, useCase } = await setup()
    const target = await Fixtures.group(groups, [])

    const refused = leftOf(await useCase.execute({ id: target.id }))

    assert.equal(refused.status, 409)
    assert.equal(refused.code, 'PERMISSION_GROUP_NOT_ARCHIVED')
  })

  test('a slug another live group took meanwhile is 409 and the group stays in the trash', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const old = await Fixtures.group(groups, [], { archived: true })
    rightOf(
      await groups.save(
        PermissionGroup.create({
          id: '22222222-2222-4222-8222-000000000001',
          slug: old.snapshot().slug,
          name: 'Novo dono do slug',
          permissions: [],
          now: Fixtures.NOW,
        }),
      ),
    )

    const refused = leftOf(await useCase.execute({ id: old.id }))

    assert.equal(refused.status, 409)
    assert.equal(refused.code, 'PERMISSION_GROUP_SLUG_TAKEN')
    assert.isNotNull(await groups.findWritable(old.id, TRASHED_MODE.ONLY))
    assert.deepEqual(events(), [])
  })

  test('an id of no group is the 404 of the resource', async ({ assert }) => {
    const { useCase } = await setup()

    const refused = leftOf(await useCase.execute({ id: Fixtures.MISSING_ID }))

    assert.equal(refused.status, 404)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND')
  })
})
