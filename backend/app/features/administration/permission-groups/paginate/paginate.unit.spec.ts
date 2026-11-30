import { test } from '@japa/runner'

import { KIT_PERMISSION, TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupPaginateUseCase from './paginate.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const useCase = await makeWithMemory(
    AdministrationPermissionGroupPaginateUseCase,
    [[PermissionGroupRepository, groups]],
  )

  return { groups, useCase }
}

/** The listing in the shape of the presenter, by name, with the trash cut. */
test.group('administration/permission-groups > paginate (unit)', (group) => {
  insideHttpContext(group)

  test('the live groups by name, each with its permissions', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    await Fixtures.group(groups, [], { name: 'Beta' })
    await Fixtures.group(groups, [KIT_PERMISSION.USERS_MANAGE], {
      name: 'Alfa',
    })
    await Fixtures.group(groups, [], { name: 'Gone', archived: true })

    const page = rightOf(await useCase.execute({}))

    assert.deepEqual(
      page.data.map((item) => item.name),
      ['Alfa', 'Beta'],
    )
    assert.deepEqual(page.data[0]?.permissions, [KIT_PERMISSION.USERS_MANAGE])
    assert.equal(page.meta.total, 2)
  })

  test('the search and the trash narrow the listing', async ({ assert }) => {
    const { groups, useCase } = await setup()
    await Fixtures.group(groups, [], { name: 'Editores' })
    await Fixtures.group(groups, [], { name: 'Leitores' })
    await Fixtures.group(groups, [], { name: 'Antigos', archived: true })

    const found = rightOf(await useCase.execute({ search: 'edit' }))
    const trash = rightOf(await useCase.execute({ trashed: TRASHED_MODE.ONLY }))

    assert.deepEqual(
      found.data.map((item) => item.name),
      ['Editores'],
    )
    assert.deepEqual(
      trash.data.map((item) => item.name),
      ['Antigos'],
    )
    assert.isNotNull(trash.data[0]?.deletedAt)
  })
})
