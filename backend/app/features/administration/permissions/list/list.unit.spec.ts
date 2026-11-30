import { test } from '@japa/runner'

import {
  KIT_PERMISSION,
  KIT_PERMISSION_AREAS,
  PERMISSIONS,
  PermissionCatalog,
} from '@maiyu/shared'

import AdministrationPermissionListUseCase from './list.use-case.ts'

import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { PermissionGroupUnitFixtures as Fixtures } from '#tests/permission-groups-unit-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE } = KIT_PERMISSION

/** The catalog of the code in the screen's areas, with the grant ceiling answered per permission. */
test.group('administration/permissions > list (unit)', (group) => {
  insideHttpContext(group)

  test('every permission of the catalog comes once, in the areas` order, the kit`s first', async ({
    assert,
  }) => {
    const useCase = await makeWithMemory(
      AdministrationPermissionListUseCase,
      [],
    )

    const listed = rightOf(
      await useCase.execute({ actor: Fixtures.manager([]) }),
    )

    assert.deepEqual(
      listed.areas.map((area) => area.id),
      PermissionCatalog.areas().map((area) => area.id),
    )
    assert.deepEqual(
      listed.areas
        .slice(0, KIT_PERMISSION_AREAS.length)
        .map((area) => area.permissions.map((item) => item.slug)),
      KIT_PERMISSION_AREAS.map((area) => [...area.slugs]),
    )
    assert.sameMembers(
      listed.areas.flatMap((area) => area.permissions.map((item) => item.slug)),
      PERMISSIONS,
    )
  })

  test('grantable is what the session holds: nothing more', async ({
    assert,
  }) => {
    const useCase = await makeWithMemory(
      AdministrationPermissionListUseCase,
      [],
    )

    const listed = rightOf(
      await useCase.execute({
        actor: Fixtures.manager([USERS_MANAGE, GROUPS_MANAGE]),
      }),
    )
    const grantable = listed.areas
      .flatMap((area) => area.permissions)
      .filter((item) => item.grantable)
      .map((item) => item.slug)

    assert.sameMembers(grantable, [USERS_MANAGE, GROUPS_MANAGE])
  })

  test('the platform owner may grant the whole catalog', async ({ assert }) => {
    const useCase = await makeWithMemory(
      AdministrationPermissionListUseCase,
      [],
    )

    const listed = rightOf(await useCase.execute({ actor: Fixtures.owner() }))

    assert.isTrue(
      listed.areas
        .flatMap((area) => area.permissions)
        .every((item) => item.grantable),
    )
  })
})
