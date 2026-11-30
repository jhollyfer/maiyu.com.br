import { test } from '@japa/runner'

import AdministrationUserPaginateUseCase from './paginate.use-case.ts'

import { UserRepository } from '#repositories/user/user.repository'
import { makeWithMemory } from '#tests/container-fixtures'
import { insideHttpContext } from '#tests/http-context-fixtures'
import { identityDoubles, seedUser } from '#tests/identity-unit-fixtures'

const BRUNO_ID = '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e'

async function setup() {
  const doubles = identityDoubles()
  const useCase = await makeWithMemory(AdministrationUserPaginateUseCase, [
    [UserRepository, doubles.users],
  ])
  const bruno = await seedUser(doubles.users, {
    id: BRUNO_ID,
    email: 'bruno@mail.com',
  })
  bruno.administer({ name: 'Bruno' }, new Date('2026-01-01T12:00:00Z'))
  await doubles.users.save(bruno)
  await seedUser(doubles.users)

  return { ...doubles, useCase }
}

/** The staff's listing: by name unless `?sort` says otherwise, in the shape of the presenter. */
test.group('administration/users > paginate (unit)', (group) => {
  insideHttpContext(group)

  test('with no sort the accounts come by name, with the page defaults', async ({
    assert,
  }) => {
    const { useCase } = await setup()

    const result = await useCase.execute({})

    assert.isTrue(result.isRight())
    if (result.isLeft()) return
    assert.deepEqual(
      result.value.data.map((user) => user.name),
      ['Ana', 'Bruno'],
    )
    assert.equal(result.value.meta.total, 2)
    assert.notProperty(result.value.data[0], 'password')
  })

  test('the search narrows the page', async ({ assert }) => {
    const { useCase } = await setup()

    const result = await useCase.execute({ search: 'bruno' })

    assert.isTrue(result.isRight())
    if (result.isLeft()) return
    assert.deepEqual(
      result.value.data.map((user) => user.id),
      [BRUNO_ID],
    )
  })
})
