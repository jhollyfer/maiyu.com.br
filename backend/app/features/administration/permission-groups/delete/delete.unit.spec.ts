import { test } from '@japa/runner'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupDeleteUseCase from './delete.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { makeWithMemory } from '#tests/container-fixtures'
import { leftOf, rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const useCase = await makeWithMemory(
    AdministrationPermissionGroupDeleteUseCase,
    [
      [PermissionGroupRepository, groups],
      [ClockContract, new ClockFake()],
    ],
  )

  return { groups, useCase }
}

/** The resource's codes over the trash base: only an archived group goes for good. */
test.group('administration/permission-groups > delete (unit)', (group) => {
  insideHttpContext(group)

  test('an archived group is deleted, with its memberships', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const live = await Fixtures.group(groups, [])
    await groups.assign(Fixtures.MANAGER_ID, [live])
    rightOf(live.archive(Fixtures.NOW))
    rightOf(await groups.save(live))

    const deleted = rightOf(await useCase.execute({ id: live.id }))

    assert.isNull(deleted)
    assert.isNull(await groups.findWritable(live.id, TRASHED_MODE.WITH))
    assert.deepEqual(await groups.heldBy(Fixtures.MANAGER_ID), [])
  })

  test('a live group is the 409 of the resource and stays', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const live = await Fixtures.group(groups, [])

    const refused = leftOf(await useCase.execute({ id: live.id }))

    assert.equal(refused.status, 409)
    assert.equal(refused.code, 'PERMISSION_GROUP_NOT_ARCHIVED')
    assert.isNotNull(await groups.findById(live.id))
  })

  test('an id of no group is the 404 of the resource', async ({ assert }) => {
    const { useCase } = await setup()

    const refused = leftOf(await useCase.execute({ id: Fixtures.MISSING_ID }))

    assert.equal(refused.status, 404)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND')
  })
})
