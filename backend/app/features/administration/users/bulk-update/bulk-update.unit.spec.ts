import { test } from '@japa/runner'

import { ACTIVE_STATUS, PLATFORM_ROLE, type Actor } from '@maiyu/shared'

import AdministrationUserBulkUpdateUseCase from './bulk-update.use-case.ts'

import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { MemoryUnitOfWork } from '#repositories/unit-of-work/unit-of-work.memory'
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

const STAFF_ID = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b'
const PEER_ID = '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e'
const IDLE_ID = '3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f'
const MISSING_ID = '9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f'
const AT = new Date('2026-01-01T12:00:00Z')

const STAFF: Actor = {
  id: STAFF_ID,
  email: 'staff@mail.com',
  phone: null,
  platformRole: PLATFORM_ROLE.ADMINISTRATOR,
  tenant: null,
  avatarId: null,
}

/**
 * The batch never refuses as a whole: it skips the session's own account, an account it does not
 * outrank, an id of no live account and an account already in the status; `modified` counts the rest.
 */
async function setup() {
  const doubles = identityDoubles()
  const useCase = await makeWithMemory(AdministrationUserBulkUpdateUseCase, [
    [UserRepository, doubles.users],
    [UnitOfWork, new MemoryUnitOfWork()],
    [ClockContract, new ClockFake()],
  ])
  await seedUser(doubles.users)
  const self = await seedUser(doubles.users, {
    id: STAFF_ID,
    email: 'staff@mail.com',
  })
  self.administer({ platformRole: PLATFORM_ROLE.ADMINISTRATOR }, AT)
  await doubles.users.save(self)
  const peer = await seedUser(doubles.users, {
    id: PEER_ID,
    email: 'peer@mail.com',
  })
  peer.administer({ platformRole: PLATFORM_ROLE.ADMINISTRATOR }, AT)
  await doubles.users.save(peer)
  await seedUser(doubles.users, {
    id: IDLE_ID,
    email: 'idle@mail.com',
    inactive: true,
  })

  return { ...doubles, useCase }
}

test.group('administration/users > bulk-update (unit)', (group) => {
  insideHttpContext(group)

  test('only the outranked accounts not yet in the status change', async ({
    assert,
  }) => {
    const { users, useCase } = await setup()

    const result = await useCase.execute({
      actor: STAFF,
      ids: [USER_ID, USER_ID, STAFF_ID, PEER_ID, IDLE_ID, MISSING_ID],
      status: ACTIVE_STATUS.INACTIVE,
    })

    assert.isTrue(result.isRight())
    if (result.isLeft()) return
    assert.equal(result.value.modified, 1)
    const status = async (id: string) =>
      (await users.findById(id))?.snapshot().status
    assert.equal(await status(USER_ID), ACTIVE_STATUS.INACTIVE)
    assert.equal(await status(STAFF_ID), ACTIVE_STATUS.ACTIVE)
    assert.equal(await status(PEER_ID), ACTIVE_STATUS.ACTIVE)
  })

  test('a batch with nothing to change answers zero, not a refusal', async ({
    assert,
  }) => {
    const { useCase } = await setup()

    const result = await useCase.execute({
      actor: STAFF,
      ids: [STAFF_ID, MISSING_ID],
      status: ACTIVE_STATUS.INACTIVE,
    })

    assert.isTrue(result.isRight())
    if (result.isLeft()) return
    assert.equal(result.value.modified, 0)
  })
})
