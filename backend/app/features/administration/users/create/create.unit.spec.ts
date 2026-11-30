import { test } from '@japa/runner'

import { PLATFORM_ROLE, type Actor } from '@maiyu/shared'

import AdministrationUserCreateUseCase from './create.use-case.ts'

import { UserRepository } from '#repositories/user/user.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { IdGeneratorContract } from '#services/id-generator/id-generator.contract'
import { IdGeneratorFake } from '#services/id-generator/id-generator.fake'
import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import {
  identityDoubles,
  seedUser,
  USER_ID,
} from '#tests/identity-unit-fixtures'

const ACTOR: Actor = {
  id: 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b',
  email: 'owner@mail.com',
  phone: null,
  platformRole: PLATFORM_ROLE.OWNER,
  tenant: null,
  avatarId: null,
}

const TYPED = {
  actor: ACTOR,
  name: 'Bia',
  password: 'Nova@1234',
  platformRole: PLATFORM_ROLE.USER,
}

async function setup() {
  const doubles = identityDoubles()
  const useCase = await makeWithMemory(AdministrationUserCreateUseCase, [
    [UserRepository, doubles.users],
    [ClockContract, new ClockFake()],
    [IdGeneratorContract, new IdGeneratorFake()],
  ])

  return { ...doubles, useCase }
}

test.group('administration/users > create (unit)', (group) => {
  insideHttpContext(group)

  test('a new e-mail is a new account with the id from the generator', async ({
    assert,
  }) => {
    const { useCase } = await setup()

    const created = rightOf(
      await useCase.execute({ ...TYPED, email: 'bia@mail.com' }),
    )

    assert.equal(created.id, '00000000-0000-4000-8000-000000000001')
  })

  test('the e-mail of an archived account revives it and ends its sessions', async ({
    assert,
  }) => {
    const { useCase, users, sessions } = await setup()
    const archived = await seedUser(users)
    archived.archive(new Date('2026-01-01T00:00:00Z'))
    await users.save(archived)
    const before = sessions.revokedAll.length

    const revived = rightOf(
      await useCase.execute({ ...TYPED, email: 'ana@mail.com' }),
    )

    assert.equal(revived.id, USER_ID)
    assert.isNull(revived.deletedAt)
    assert.deepEqual(sessions.revokedAll.slice(before), [USER_ID])
  })

  test('the e-mail of a live account is the 409 at the field', async ({
    assert,
  }) => {
    const { useCase, users } = await setup()
    await seedUser(users)

    const result = await useCase.execute({ ...TYPED, email: 'ana@mail.com' })

    assert.isTrue(result.isLeft())
    if (result.isRight()) return
    assert.equal(result.value.status, 409)
    assert.equal(result.value.code, 'USER_EMAIL_TAKEN')
  })
})
