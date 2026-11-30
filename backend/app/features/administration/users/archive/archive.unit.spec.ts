import { test } from '@japa/runner'

import { TRASHED_MODE } from '@maiyu/shared'

import AdministrationUserArchiveUseCase from './archive.use-case.ts'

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
  const clock = new ClockFake()
  const useCase = await makeWithMemory(AdministrationUserArchiveUseCase, [
    [UserRepository, doubles.users],
    [ClockContract, clock],
  ])

  return { ...doubles, clock, useCase }
}

/** The resource's codes over the trash base (`_shared.trash.base.ts`): 200, 404 and 409. */
test.group('administration/users > archive (unit)', (group) => {
  insideHttpContext(group)

  test('a live account goes to the trash at the clock time', async ({
    assert,
  }) => {
    const { users, clock, useCase } = await setup()
    await seedUser(users)

    const result = await useCase.execute({ id: USER_ID })

    assert.isTrue(result.isRight())
    if (result.isLeft()) return
    assert.equal(result.value.deletedAt, clock.now().toJSDate().toISOString())
    assert.isNotNull(await users.findWritable(USER_ID, TRASHED_MODE.ONLY))
  })

  test('an account already in the trash is the 409 of the resource', async ({
    assert,
  }) => {
    const { users, useCase } = await setup()
    await seedUser(users)
    await useCase.execute({ id: USER_ID })

    const result = await useCase.execute({ id: USER_ID })

    assert.isTrue(result.isLeft())
    if (result.isRight()) return
    assert.equal(result.value.status, 409)
    assert.equal(result.value.code, 'USER_ALREADY_ARCHIVED')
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
