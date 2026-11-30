import { test } from '@japa/runner'

import { KIT_PERMISSION } from '@maiyu/shared'

import AdministrationUserGroupSaveUseCase from './save.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { MemoryUnitOfWork } from '#repositories/unit-of-work/unit-of-work.memory'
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
import { SecurityEventFixtures } from '#tests/security-event-fixtures'

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE, AUDIT_LOGS_READ } =
  KIT_PERMISSION

async function setup() {
  const doubles = identityDoubles()
  const groups = new PermissionGroupMemoryRepository()
  const useCase = await makeWithMemory(AdministrationUserGroupSaveUseCase, [
    [UserRepository, doubles.users],
    [PermissionGroupRepository, groups],
    [UnitOfWork, new MemoryUnitOfWork()],
  ])

  return { ...doubles, groups, useCase }
}

async function heldIds(
  groups: PermissionGroupRepository,
  userId: string,
): Promise<string[]> {
  return (await groups.heldBy(userId)).map((group) => group.id)
}

/** The set of groups of an account, under the grant ceiling and the self-lock of the entity. */
test.group('administration/user-groups > save (unit)', (group) => {
  insideHttpContext(group)
  const events = SecurityEventFixtures.capture(group)

  test('the set replaces the one the account had, and the change is told', async ({
    assert,
  }) => {
    const { users, groups, useCase } = await setup()
    await seedUser(users)
    const old = await Fixtures.group(groups, [USERS_MANAGE], { name: 'Old' })
    const beta = await Fixtures.group(groups, [USERS_MANAGE], { name: 'Beta' })
    const alfa = await Fixtures.group(groups, [], { name: 'Alfa' })
    await groups.assign(USER_ID, [old])

    const saved = rightOf(
      await useCase.execute({
        actor: await Fixtures.managing(groups, [USERS_MANAGE]),
        params: { id: USER_ID },
        groupIds: [beta.id, alfa.id, beta.id],
      }),
    )

    assert.deepEqual(
      saved.groups.map((item) => item.name),
      ['Alfa', 'Beta'],
    )
    assert.deepEqual(await heldIds(groups, USER_ID), [alfa.id, beta.id])
    assert.deepEqual(events(), [
      {
        event: 'permissions_changed',
        userId: USER_ID,
        reason: 'groups_assigned',
      },
    ])
  })

  test('the same set again changes nothing and tells nothing', async ({
    assert,
  }) => {
    const { users, groups, useCase } = await setup()
    await seedUser(users)
    const kept = await Fixtures.group(groups, [])
    await groups.assign(USER_ID, [kept])

    rightOf(
      await useCase.execute({
        actor: await Fixtures.managing(groups, [USERS_MANAGE]),
        params: { id: USER_ID },
        groupIds: [kept.id],
      }),
    )

    assert.deepEqual(events(), [])
  })

  test('giving a group above the session is the 403 of the ceiling and nothing changes', async ({
    assert,
  }) => {
    const { users, groups, useCase } = await setup()
    await seedUser(users)
    const within = await Fixtures.group(groups, [USERS_MANAGE])
    const above = await Fixtures.group(groups, [STORAGES_MANAGE])

    const refused = leftOf(
      await useCase.execute({
        actor: await Fixtures.managing(groups, [USERS_MANAGE]),
        params: { id: USER_ID },
        groupIds: [within.id, above.id],
      }),
    )

    assert.equal(refused.status, 403)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_CEILING')
    assert.deepEqual(await heldIds(groups, USER_ID), [])
    assert.deepEqual(events(), [])
  })

  test('taking away a group above the session is refused; leaving it where it is passes', async ({
    assert,
  }) => {
    const { users, groups, useCase } = await setup()
    await seedUser(users)
    const actor = await Fixtures.managing(groups, [
      USERS_MANAGE,
      AUDIT_LOGS_READ,
    ])
    const above = await Fixtures.group(groups, [STORAGES_MANAGE])
    const within = await Fixtures.group(groups, [AUDIT_LOGS_READ])
    await groups.assign(USER_ID, [above])

    const refused = leftOf(
      await useCase.execute({
        actor,
        params: { id: USER_ID },
        groupIds: [within.id],
      }),
    )
    const kept = await useCase.execute({
      actor,
      params: { id: USER_ID },
      groupIds: [above.id, within.id],
    })

    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_CEILING')
    assert.isTrue(kept.isRight())
    assert.sameMembers(await heldIds(groups, USER_ID), [above.id, within.id])
  })

  test('the session does not take the management from its own account', async ({
    assert,
  }) => {
    const { users, groups, useCase } = await setup()
    await seedUser(users, { id: Fixtures.MANAGER_ID })
    const admins = await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE])
    const plain = await Fixtures.group(groups, [USERS_MANAGE])
    await groups.assign(Fixtures.MANAGER_ID, [admins])

    const refused = leftOf(
      await useCase.execute({
        actor: Fixtures.manager([USERS_MANAGE, GROUPS_MANAGE]),
        params: { id: Fixtures.MANAGER_ID },
        groupIds: [plain.id],
      }),
    )

    assert.equal(refused.status, 403)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK')
    assert.deepEqual(await heldIds(groups, Fixtures.MANAGER_ID), [admins.id])
  })

  test('an id of no live group is the 404 of the group and nothing changes', async ({
    assert,
  }) => {
    const { users, groups, useCase } = await setup()
    await seedUser(users)
    const live = await Fixtures.group(groups, [])
    const archived = await Fixtures.group(groups, [], { archived: true })

    for (const id of [archived.id, Fixtures.MISSING_ID]) {
      const refused = leftOf(
        await useCase.execute({
          actor: await Fixtures.managing(groups, [USERS_MANAGE]),
          params: { id: USER_ID },
          groupIds: [live.id, id],
        }),
      )

      assert.equal(refused.status, 404)
      assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND')
    }
    assert.deepEqual(await heldIds(groups, USER_ID), [])
  })

  test('an id of no account is the 404 of the account', async ({ assert }) => {
    const { useCase } = await setup()

    const refused = leftOf(
      await useCase.execute({
        actor: Fixtures.owner(),
        params: { id: Fixtures.MISSING_ID },
        groupIds: [],
      }),
    )

    assert.equal(refused.status, 404)
    assert.equal(refused.code, 'ADMINISTRATION_USER_NOT_FOUND')
  })
})
