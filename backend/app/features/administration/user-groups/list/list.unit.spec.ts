import { test } from '@japa/runner'

import { KIT_PERMISSION } from '@maiyu/shared'

import AdministrationUserGroupListUseCase from './list.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UserRepository } from '#repositories/user/user.repository'
import { makeWithMemory } from '#tests/container-fixtures'
import { leftOf, rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import {
  identityDoubles,
  seedUser,
  USER_ID,
} from '#tests/identity-unit-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'

async function setup() {
  const doubles = identityDoubles()
  const groups = new PermissionGroupMemoryRepository()
  const useCase = await makeWithMemory(AdministrationUserGroupListUseCase, [
    [UserRepository, doubles.users],
    [PermissionGroupRepository, groups],
  ])

  return { ...doubles, groups, useCase }
}

/** The live groups of a live account, by name, without their permissions. */
test.group('administration/user-groups > list (unit)', (group) => {
  insideHttpContext(group)

  test('the live groups of the account by name, an archived one left out', async ({
    assert,
  }) => {
    const { users, groups, useCase } = await setup()
    await seedUser(users)
    const beta = await Fixtures.group(groups, [KIT_PERMISSION.USERS_MANAGE], {
      name: 'Beta',
    })
    const alfa = await Fixtures.group(groups, [], {
      name: 'Alfa',
      system: true,
    })
    const paused = await Fixtures.group(groups, [], { name: 'Gama' })
    await groups.assign(USER_ID, [beta, alfa, paused])
    rightOf(paused.archive(Fixtures.NOW))
    rightOf(await groups.save(paused))

    const listed = rightOf(await useCase.execute({ id: USER_ID }))

    assert.deepEqual(listed.groups, [
      {
        id: alfa.id,
        slug: alfa.snapshot().slug,
        name: 'Alfa',
        system: true,
      },
      {
        id: beta.id,
        slug: beta.snapshot().slug,
        name: 'Beta',
        system: false,
      },
    ])
  })

  test('an id of no account is the 404 of the account', async ({ assert }) => {
    const { useCase } = await setup()

    const refused = leftOf(await useCase.execute({ id: Fixtures.MISSING_ID }))

    assert.equal(refused.status, 404)
    assert.equal(refused.code, 'ADMINISTRATION_USER_NOT_FOUND')
  })
})
