import { test } from '@japa/runner'

import { KIT_PERMISSION } from '@maiyu/shared'

import LookupPermissionGroupPaginateUseCase from './paginate.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE } = KIT_PERMISSION

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const useCase = await makeWithMemory(LookupPermissionGroupPaginateUseCase, [
    [PermissionGroupRepository, groups],
  ])

  return { groups, useCase }
}

/** The group picker: the live groups by name, each with the ceiling's answer for the session. */
test.group('lookup/permission-groups > paginate (unit)', (group) => {
  insideHttpContext(group)

  test('the live groups by name, with only what the picker shows', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    await Fixtures.group(groups, [], { name: 'Beta' })
    await Fixtures.group(groups, [], { name: 'Alfa', system: true })
    await Fixtures.group(groups, [], { name: 'Gone', archived: true })

    const page = rightOf(
      await useCase.execute({ actor: Fixtures.manager([USERS_MANAGE]) }),
    )

    assert.deepEqual(
      page.data.map((item) => item.name),
      ['Alfa', 'Beta'],
    )
    assert.equal(page.meta.total, 2)
    assert.sameMembers(Object.keys(page.data[0] ?? {}), [
      'id',
      'slug',
      'name',
      'system',
      'assignable',
    ])
    assert.isTrue(page.data[0]?.system)
  })

  test('assignable is the grant ceiling: only a group whose every permission the session holds', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    await Fixtures.group(groups, [USERS_MANAGE], { name: 'Within' })
    await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE], {
      name: 'Above',
    })
    await Fixtures.group(groups, [], { name: 'Empty' })

    const page = rightOf(
      await useCase.execute({ actor: Fixtures.manager([USERS_MANAGE]) }),
    )

    assert.deepEqual(
      page.data.map((item) => [item.name, item.assignable]),
      [
        ['Above', false],
        ['Empty', true],
        ['Within', true],
      ],
    )
  })

  test('the platform owner may assign every group, and the search narrows by name', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    await Fixtures.group(groups, [GROUPS_MANAGE], { name: 'Editores' })
    await Fixtures.group(groups, [USERS_MANAGE], { name: 'Leitores' })

    const all = rightOf(await useCase.execute({ actor: Fixtures.owner() }))
    const found = rightOf(
      await useCase.execute({ actor: Fixtures.owner(), search: 'edit' }),
    )

    assert.isTrue(all.data.every((item) => item.assignable))
    assert.deepEqual(
      found.data.map((item) => item.name),
      ['Editores'],
    )
  })
})
