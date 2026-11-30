import { test } from '@japa/runner'

import { KIT_PERMISSION, TRASHED_MODE } from '@maiyu/shared'

import AdministrationPermissionGroupCreateUseCase from './create.use-case.ts'

import { PermissionGroupMemoryRepository } from '#repositories/permission-group/permission-group.memory.repository'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { IdGeneratorContract } from '#services/id-generator/id-generator.contract'
import { IdGeneratorFake } from '#services/id-generator/id-generator.fake'
import { makeWithMemory } from '#tests/container-fixtures'
import { leftOf, rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'

const { USERS_MANAGE, AUDIT_LOGS_READ } = KIT_PERMISSION

const PAYLOAD = {
  name: 'Editores',
  slug: 'editors',
  description: 'Quem publica',
  permissions: [USERS_MANAGE, AUDIT_LOGS_READ, USERS_MANAGE],
}

async function setup() {
  const groups = new PermissionGroupMemoryRepository()
  const clock = new ClockFake()
  const useCase = await makeWithMemory(
    AdministrationPermissionGroupCreateUseCase,
    [
      [PermissionGroupRepository, groups],
      [IdGeneratorContract, new IdGeneratorFake()],
      [ClockContract, clock],
    ],
  )

  return { groups, clock, useCase }
}

/** The birth of a group: the generator's id, the clock's instant, the slug among the live ones. */
test.group('administration/permission-groups > create (unit)', (group) => {
  insideHttpContext(group)

  test('the group is born live, the client`s, with each permission once', async ({
    assert,
  }) => {
    const { groups, clock, useCase } = await setup()

    const created = rightOf(await useCase.execute(PAYLOAD))

    assert.deepInclude(created, {
      id: '00000000-0000-4000-8000-000000000001',
      slug: 'editors',
      name: 'Editores',
      description: 'Quem publica',
      system: false,
      permissions: [AUDIT_LOGS_READ, USERS_MANAGE],
      createdAt: clock.now().toJSDate().toISOString(),
      deletedAt: null,
    })
    assert.isNotNull(await groups.findById(created.id))
  })

  test('the slug of another live group is the 409 at the field and nothing is born', async ({
    assert,
  }) => {
    const { groups, useCase } = await setup()
    rightOf(await useCase.execute(PAYLOAD))

    const refused = leftOf(await useCase.execute({ ...PAYLOAD, name: 'Outro' }))

    assert.equal(refused.status, 409)
    assert.equal(refused.code, 'PERMISSION_GROUP_SLUG_TAKEN')
    assert.property(refused.errors, 'slug')
    assert.isNull(
      await groups.findWritable(
        '00000000-0000-4000-8000-000000000002',
        TRASHED_MODE.WITH,
      ),
    )
  })

  test('the slug of an archived group is free', async ({ assert }) => {
    const { groups, clock, useCase } = await setup()
    const first = rightOf(await useCase.execute(PAYLOAD))
    const stored = await groups.findById(first.id)
    stored?.archive(clock.now().toJSDate())
    if (stored) rightOf(await groups.save(stored))

    const second = await useCase.execute(PAYLOAD)

    assert.isTrue(second.isRight())
  })
})
