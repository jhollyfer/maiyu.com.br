import { test } from '@japa/runner'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationUserDeleteUseCase from './delete.use-case.ts'

import { UserRepository } from '#repositories/user/user.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { makeWithMemory } from '#tests/container-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import {
  identityDoubles,
  seedUser,
  USER_ID,
} from '#tests/identity-unit-fixtures'

const MISSING_ID = '9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f'

async function setup() {
  const doubles = identityDoubles()
  const useCase = await makeWithMemory(AdministrationUserDeleteUseCase, [
    [UserRepository, doubles.users],
    [ClockContract, new ClockFake()],
  ])

  return { ...doubles, useCase }
}

/** Deletion only from the trash: one click never loses a live account. */
test.group('administration/users > delete (unit)', (group) => {
  insideHttpContext(group)

  test('an account in the trash goes for good', async ({ assert }) => {
    const { users, useCase } = await setup()
    const user = await seedUser(users)
    user.archive(new Date('2026-01-01T12:00:00Z'))
    await users.save(user)

    const result = await useCase.execute({ id: USER_ID })

    assert.isTrue(result.isRight())
    if (result.isLeft()) return
    assert.isNull(result.value)
    assert.isNull(await users.findWritable(USER_ID, TRASHED_MODE.WITH))
  })

  test('a live account is the 409 of the resource and stays', async ({
    assert,
  }) => {
    const { users, useCase } = await setup()
    await seedUser(users)

    const result = await useCase.execute({ id: USER_ID })

    assert.isTrue(result.isLeft())
    if (result.isRight()) return
    assert.equal(result.value.status, 409)
    assert.equal(result.value.code, 'USER_NOT_ARCHIVED')
    assert.isNotNull(await users.findWritable(USER_ID, TRASHED_MODE.WITH))
  })

  test('an id of no account is the 404 of the resource', async ({ assert }) => {
    const { useCase } = await setup()

    const result = await useCase.execute({ id: MISSING_ID })

    assert.isTrue(result.isLeft())
    if (result.isRight()) return
    assert.equal(result.value.status, 404)
    assert.equal(result.value.code, 'ADMINISTRATION_USER_NOT_FOUND')
  })
})
