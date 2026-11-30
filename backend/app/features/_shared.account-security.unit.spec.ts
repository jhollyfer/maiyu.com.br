import { test } from '@japa/runner'

import { ACTIVE_STATUS, PLATFORM_ROLE } from '@maiyu/shared'

import { AccountSecurity } from './_shared.account-security.ts'

import SecurityEvent from '#core/security-event'
import { SessionFields } from '#core/session-fields'
import type { UserProps } from '#domain/user/user.entity'
import { identityDoubles, seedUser } from '#tests/identity-unit-fixtures'
import {
  SecurityEventFixtures,
  type RecordedSecurityEvent,
} from '#tests/security-event-fixtures'

class Account {
  /**
   * The stored account, from the project's own fixture: `UserProps` is the project's
   * (`domain/user/user.entity.ts`, extension point), so the spec never writes one by hand.
   */
  static async stored(): Promise<Readonly<UserProps>> {
    const user = await seedUser(identityDoubles().users)

    return user.snapshot()
  }

  /** The event names and the `reasons` of the lines written, in order. */
  static summary(events: ReadonlyArray<RecordedSecurityEvent>) {
    return events.map((event) => [event.event, event.reasons ?? null])
  }
}

test.group('features > account security (unit)', (group) => {
  const events = SecurityEventFixtures.capture(group)

  test('a name or a photo alone writes no line', async ({ assert }) => {
    const account = await Account.stored()

    AccountSecurity.record({
      stored: account,
      saved: { ...account, name: 'Ana Maria', avatarId: account.id },
    })

    assert.deepEqual(events(), [])
  })

  test('a new password is password_changed and the sessions it ended', async ({
    assert,
  }) => {
    const account = await Account.stored()

    AccountSecurity.record({
      stored: account,
      saved: { ...account, password: 'Nova@12345' },
    })

    assert.deepEqual(Account.summary(events()), [
      ['password_changed', null],
      ['sessions_revoked', 'password_changed'],
    ])
    assert.equal(events()[0]?.userId, account.id)
  })

  test('a new role carries both roles, and a new e-mail never the address', async ({
    assert,
  }) => {
    const account = await Account.stored()

    AccountSecurity.record({
      stored: account,
      saved: {
        ...account,
        email: 'outra@mail.com',
        platformRole: PLATFORM_ROLE.ADMINISTRATOR,
      },
    })

    assert.deepEqual(Account.summary(events()), [
      ['email_changed', null],
      ['role_changed', null],
      ['sessions_revoked', 'role_changed,email_changed'],
    ])
    assert.equal(events()[1]?.from, PLATFORM_ROLE.USER)
    assert.equal(events()[1]?.to, PLATFORM_ROLE.ADMINISTRATOR)
    assert.notInclude(JSON.stringify(events()), 'mail.com')
  })

  test('the phone, the status and the trash end the sessions with no event of their own', async ({
    assert,
  }) => {
    const account = await Account.stored()

    AccountSecurity.record({
      stored: account,
      saved: {
        ...account,
        phone: '+5597991234567',
        status: ACTIVE_STATUS.INACTIVE,
        deletedAt: new Date('2026-02-01T00:00:00Z'),
      },
    })

    assert.deepEqual(Account.summary(events()), [
      ['sessions_revoked', 'phone_changed,status_changed,archived'],
    ])
    assert.notInclude(JSON.stringify(events()), '+5597991234567')
  })

  test('a logger that throws does not reach the caller: the change is already saved', async ({
    assert,
  }) => {
    const account = await Account.stored()
    const recordCurrent = SecurityEvent.recordCurrent.bind(SecurityEvent)
    SecurityEvent.recordCurrent = () => {
      throw new Error('the log destination is gone')
    }

    try {
      assert.doesNotThrow(() =>
        AccountSecurity.record({
          stored: account,
          saved: { ...account, password: 'Nova@12345' },
        }),
      )
    } finally {
      SecurityEvent.recordCurrent = recordCurrent
    }
  })

  test('the reasons follow the fields the repository ends the sessions for', ({
    assert,
  }) => {
    assert.deepEqual(Object.keys(AccountSecurity.REASONS), [
      ...SessionFields.ALL,
    ])
  })

  test('leaving the trash writes no line', async ({ assert }) => {
    const account = await Account.stored()

    AccountSecurity.record({
      stored: { ...account, deletedAt: new Date('2026-02-01T00:00:00Z') },
      saved: account,
    })

    assert.deepEqual(events(), [])
  })
})
