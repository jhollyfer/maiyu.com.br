import { test } from '@japa/runner'

import { KIT_PERMISSION } from '@maiyu/shared'

import AdministrationPermissionGroupShowUseCase from './show.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { makeWithMemory } from '#tests/container-fixtures'
import { leftOf, rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const useCase = await makeWithMemory(
    AdministrationPermissionGroupShowUseCase,
    [[PermissionGroupRepository, groups]],
  )

  return { groups, useCase }
}

/** One group, live or in the trash, in the shape of the presenter. */
test.group('administration/permission-groups > show (unit)', (group) => {
  insideHttpContext(group)

  test('a group in the trash opens, so it can be brought back', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const archived = await Fixtures.group(
      groups,
      [KIT_PERMISSION.USERS_MANAGE],
      { archived: true },
    )

    const shown = rightOf(await useCase.execute({ id: archived.id }))

    assert.equal(shown.id, archived.id)
    assert.isNotNull(shown.deletedAt)
    assert.deepEqual(shown.permissions, [KIT_PERMISSION.USERS_MANAGE])
    assert.notProperty(shown, 'grantedByDefault')
  })

  test('an id of no group is the 404 of the resource', async ({ assert }) => {
    const { useCase } = await setup()

    const refused = leftOf(await useCase.execute({ id: Fixtures.MISSING_ID }))

    assert.equal(refused.status, 404)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND')
  })
})
