import { test } from '@japa/runner'

import AdministrationUserShowUseCase from './show.use-case.ts'

import { UserRepository } from '#repositories/user/user.repository'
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
  const useCase = await makeWithMemory(AdministrationUserShowUseCase, [
    [UserRepository, doubles.users],
  ])

  return { ...doubles, useCase }
}

/** One account, live or in the trash, in the shape of the presenter: never the password. */
test.group('administration/users > show (unit)', (group) => {
  insideHttpContext(group)

  test('an account in the trash opens, so the staff can bring it back', async ({
    assert,
  }) => {
    const { users, useCase } = await setup()
    const user = await seedUser(users)
    user.archive(new Date('2026-01-01T12:00:00Z'))
    await users.save(user)

    const result = await useCase.execute({ id: USER_ID })

    assert.isTrue(result.isRight())
    if (result.isLeft()) return
    assert.equal(result.value.id, USER_ID)
    assert.isNotNull(result.value.deletedAt)
    assert.notProperty(result.value, 'password')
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
