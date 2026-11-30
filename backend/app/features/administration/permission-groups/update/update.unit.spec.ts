import { test } from '@japa/runner'

import { KIT_PERMISSION } from '@maiyu/shared'

import AdministrationPermissionGroupUpdateUseCase from './update.use-case.ts'

import { SignUpGroupConfig } from '#database/data/permission-groups'
import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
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

const { USERS_MANAGE, GROUPS_MANAGE, STORAGES_MANAGE } = KIT_PERMISSION

const SIGN_UP_SLUG = 'spec-sign-up'

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const clock = new ClockFake()
  const useCase = await makeWithMemory(
    AdministrationPermissionGroupUpdateUseCase,
    [
      [PermissionGroupRepository, groups],
      [UnitOfWork, new MemoryUnitOfWork()],
      [ClockContract, clock],
      // The spec's own sign-up group, never the project's list.
      [SignUpGroupConfig, new SignUpGroupConfig(SIGN_UP_SLUG, [])],
    ],
  )

  return { groups, clock, useCase }
}

/** The edit of a live group: what the form holds replaces what the group had, but the slug. */
test.group('administration/permission-groups > update (unit)', (group) => {
  insideHttpContext(group)
  const events = SecurityEventFixtures.capture(group)

  test('the name, the description and the permissions are replaced, and the change is told', async ({
    assert,
  }) => {
    const { groups, clock, useCase } = await setup()
    const actor = Fixtures.manager([USERS_MANAGE, GROUPS_MANAGE])
    await groups.assign(actor.id, [
      await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE]),
    ])
    const target = await Fixtures.group(groups, [USERS_MANAGE])

    const updated = rightOf(
      await useCase.execute({
        actor,
        params: { id: target.id },
        name: 'Outro',
        description: 'Novo',
        permissions: [GROUPS_MANAGE],
      }),
    )

    assert.deepInclude(updated, {
      name: 'Outro',
      description: 'Novo',
      slug: target.snapshot().slug,
      permissions: [GROUPS_MANAGE],
      updatedAt: clock.now().toJSDate().toISOString(),
    })
    assert.deepEqual(
      (await groups.findById(target.id))?.snapshot().permissions,
      [GROUPS_MANAGE],
    )
    assert.deepEqual(events(), [
      {
        event: 'permissions_changed',
        groupId: target.id,
        reason: 'group_edited',
      },
    ])
  })

  test('an edit that keeps the permissions tells nothing', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const actor = Fixtures.owner()
    const target = await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE])

    rightOf(
      await useCase.execute({
        actor,
        params: { id: target.id },
        name: 'Só o nome',
        description: null,
        permissions: [GROUPS_MANAGE, USERS_MANAGE],
      }),
    )

    assert.deepEqual(events(), [])
  })

  test('a group in the trash or of no id is the 404 of the resource', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const archived = await Fixtures.group(groups, [], { archived: true })

    for (const id of [archived.id, Fixtures.MISSING_ID]) {
      const refused = leftOf(
        await useCase.execute({
          actor: Fixtures.owner(),
          params: { id },
          name: 'x',
          description: null,
          permissions: [],
        }),
      )

      assert.equal(refused.status, 404)
      assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND')
    }
    assert.deepEqual(events(), [])
  })

  test('the rule is asked again over the groups the session holds now, not over what the request read', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    // The request was authenticated with the management; meanwhile another change left the
    // session with one group only, the one this edit would clear.
    const actor = Fixtures.manager([USERS_MANAGE, GROUPS_MANAGE])
    const last = await Fixtures.group(groups, [USERS_MANAGE, GROUPS_MANAGE])
    await groups.assign(actor.id, [last])

    const refused = leftOf(
      await useCase.execute({
        actor,
        params: { id: last.id },
        name: 'x',
        description: null,
        permissions: [],
      }),
    )

    assert.equal(refused.status, 403)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK')
    assert.deepEqual((await groups.findById(last.id))?.snapshot().permissions, [
      GROUPS_MANAGE,
      USERS_MANAGE,
    ])
    assert.deepEqual(events(), [])
  })

  test('the sign-up group receives no management permission, not even from the platform owner', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const signUp = PermissionGroup.restore({
      id: '33333333-3333-4333-8333-000000000001',
      slug: SIGN_UP_SLUG,
      name: 'Cadastro',
      description: null,
      system: true,
      permissions: [],
      createdAt: Fixtures.NOW,
      updatedAt: Fixtures.NOW,
      deletedAt: null,
    })
    rightOf(await groups.save(signUp))

    const refused = leftOf(
      await useCase.execute({
        actor: Fixtures.owner(),
        params: { id: signUp.id },
        name: 'Cadastro',
        description: null,
        permissions: [USERS_MANAGE],
      }),
    )
    const allowed = await useCase.execute({
      actor: Fixtures.owner(),
      params: { id: signUp.id },
      name: 'Cadastro',
      description: null,
      permissions: [STORAGES_MANAGE],
    })

    assert.equal(refused.status, 403)
    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_SIGN_UP')
    assert.isTrue(allowed.isRight())
    assert.deepEqual(
      (await groups.findById(signUp.id))?.snapshot().permissions,
      [STORAGES_MANAGE],
    )
  })

  test('the ceiling is the capability of the groups held now: a permission the session lost is not granted', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    const actor = Fixtures.manager([GROUPS_MANAGE, STORAGES_MANAGE])
    await groups.assign(actor.id, [
      await Fixtures.group(groups, [GROUPS_MANAGE]),
    ])
    const target = await Fixtures.group(groups, [])

    const refused = leftOf(
      await useCase.execute({
        actor,
        params: { id: target.id },
        name: 'x',
        description: null,
        permissions: [STORAGES_MANAGE],
      }),
    )

    assert.equal(refused.code, 'ADMINISTRATION_PERMISSION_GROUP_CEILING')
  })
})
