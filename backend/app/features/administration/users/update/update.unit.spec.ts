import { test } from '@japa/runner'

import { PLATFORM_ROLE, type Actor } from '@maiyu/shared'

import AdministrationUserUpdateUseCase from './update.use-case.ts'

import SecurityEvent from '#core/security-event'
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
import { SecurityEventFixtures } from '#tests/security-event-fixtures'

const STAFF: Actor = {
  id: 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b',
  email: 'staff@mail.com',
  phone: null,
  platformRole: PLATFORM_ROLE.ADMINISTRATOR,
  tenant: null,
  avatarId: null,
}

const OWNER: Actor = { ...STAFF, platformRole: PLATFORM_ROLE.OWNER }

/**
 * The use case asks the rule again over the row it reads, not only the controller's policy: an
 * account promoted after the policy read is refused here, with the policy's `403`.
 */
test.group('administration/users > update (unit)', (group) => {
  insideHttpContext(group)
  const events = SecurityEventFixtures.capture(group)

  test('a new role and a new e-mail are one line each, and one for the sessions they ended', async ({
    assert,
  }) => {
    const doubles = identityDoubles()
    await seedUser(doubles.users)
    const useCase = await makeWithMemory(AdministrationUserUpdateUseCase, [
      [UserRepository, doubles.users],
      [UnitOfWork, new MemoryUnitOfWork()],
      [ClockContract, new ClockFake()],
    ])

    const result = await useCase.execute({
      actor: OWNER,
      params: { id: USER_ID },
      email: 'nova@mail.com',
      platformRole: PLATFORM_ROLE.ADMINISTRATOR,
    })

    assert.isTrue(result.isRight())
    assert.deepEqual(events(), [
      { event: 'email_changed', userId: USER_ID },
      {
        event: 'role_changed',
        userId: USER_ID,
        from: PLATFORM_ROLE.USER,
        to: PLATFORM_ROLE.ADMINISTRATOR,
      },
      {
        event: 'sessions_revoked',
        userId: USER_ID,
        reasons: 'role_changed,email_changed',
      },
    ])
  })

  test('a security line that fails to write does not turn the saved edit into a 500', async ({
    assert,
  }) => {
    const doubles = identityDoubles()
    await seedUser(doubles.users)
    const useCase = await makeWithMemory(AdministrationUserUpdateUseCase, [
      [UserRepository, doubles.users],
      [UnitOfWork, new MemoryUnitOfWork()],
      [ClockContract, new ClockFake()],
    ])
    const recordCurrent = SecurityEvent.recordCurrent.bind(SecurityEvent)
    SecurityEvent.recordCurrent = () => {
      throw new Error('the log destination is gone')
    }

    try {
      const result = await useCase.execute({
        actor: OWNER,
        params: { id: USER_ID },
        email: 'nova@mail.com',
      })

      assert.isTrue(result.isRight())
    } finally {
      SecurityEvent.recordCurrent = recordCurrent
    }
    assert.equal(
      (await doubles.users.findById(USER_ID))?.snapshot().email,
      'nova@mail.com',
    )
  })

  test('a new name alone writes no security line', async ({ assert }) => {
    const doubles = identityDoubles()
    await seedUser(doubles.users)
    const useCase = await makeWithMemory(AdministrationUserUpdateUseCase, [
      [UserRepository, doubles.users],
      [UnitOfWork, new MemoryUnitOfWork()],
      [ClockContract, new ClockFake()],
    ])

    const result = await useCase.execute({
      actor: OWNER,
      params: { id: USER_ID },
      name: 'Ana Maria',
    })

    assert.isTrue(result.isRight())
    assert.deepEqual(events(), [])
  })

  test('an account promoted between the policy and the write is refused with the policy 403', async ({
    assert,
  }) => {
    const doubles = identityDoubles()
    const target = await seedUser(doubles.users)
    target.administer(
      { platformRole: PLATFORM_ROLE.ADMINISTRATOR },
      new Date('2026-01-01T00:00:00Z'),
    )
    await doubles.users.save(target)
    const useCase = await makeWithMemory(AdministrationUserUpdateUseCase, [
      [UserRepository, doubles.users],
      [UnitOfWork, new MemoryUnitOfWork()],
      [ClockContract, new ClockFake()],
    ])

    const result = await useCase.execute({
      actor: STAFF,
      params: { id: USER_ID },
      name: 'Outro',
    })

    assert.isTrue(result.isLeft())
    if (result.isRight()) return
    assert.equal(result.value.status, 403)
    assert.equal(result.value.code, 'ADMINISTRATION_USER_PRIVILEGED')
    assert.deepEqual(events(), [])
    assert.equal(
      (await doubles.users.findById(USER_ID))?.snapshot().name,
      'Ana',
    )
  })
})
