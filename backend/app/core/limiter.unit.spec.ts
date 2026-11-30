import { errors, LimiterManager, stores } from '@adonisjs/limiter'
import { test } from '@japa/runner'

import {
  anonymousWriteThrottle,
  CostlyThrottle,
  costlyThrottle,
  LimiterKey,
  PasswordAttempts,
  signInAccountThrottle,
  ThrottleRule,
} from '#start/limiter.base'

test.group('start/limiter.base > LimiterKey (unit)', () => {
  test('the account key is the same for any case and spacing of the e-mail', ({
    assert,
  }) => {
    assert.equal(
      LimiterKey.account('  Ana@Escola.COM '),
      LimiterKey.account('ana@escola.com'),
    )
  })

  test('the account key is the same for a phone with or without mask and +55', ({
    assert,
  }) => {
    assert.equal(
      LimiterKey.account('(97) 99123-4567'),
      LimiterKey.account('+5597991234567'),
    )
  })

  test('the account key never holds the e-mail in clear text', ({ assert }) => {
    const key = LimiterKey.account('ana@escola.com')

    assert.match(key ?? '', /^signin:[0-9a-f]{64}$/)
    assert.notInclude(key ?? '', 'ana')
  })

  test('the account bucket by id is the same for every login of the account', ({
    assert,
  }) => {
    const key = LimiterKey.accountOf('u1')

    assert.equal(key, LimiterKey.accountOf('u1'))
    assert.notEqual(key, LimiterKey.accountOf('u2'))
    assert.notEqual(key, LimiterKey.account('ana@escola.com'))
  })

  test('without a usable e-mail there is no account key', ({ assert }) => {
    assert.isNull(LimiterKey.account(undefined))
    assert.isNull(LimiterKey.account(42))
    assert.isNull(LimiterKey.account('   '))
  })

  test('the refresh key is one bucket per token, without the token in clear text', ({
    assert,
  }) => {
    const key = LimiterKey.refresh('oat_abc.def')

    assert.match(key ?? '', /^refresh:[0-9a-f]{64}$/)
    assert.notInclude(key ?? '', 'oat_abc')
    assert.equal(key, LimiterKey.refresh('oat_abc.def'))
    assert.notEqual(key, LimiterKey.refresh('oat_abc.deg'))
  })

  test('without a refresh cookie there is no token key', ({ assert }) => {
    assert.isNull(LimiterKey.refresh(undefined))
    assert.isNull(LimiterKey.refresh(''))
  })

  test('the per-user key carries the scope, so quotas do not mix', ({
    assert,
  }) => {
    assert.equal(LimiterKey.user('upload', { id: 'u1' }), 'upload:u1')
    assert.notEqual(
      LimiterKey.user('upload', { id: 'u1' }),
      LimiterKey.user('account', { id: 'u1' }),
    )
  })

  test('without a session there is no per-user key', ({ assert }) => {
    assert.isNull(LimiterKey.user('upload', undefined))
  })

  test('the credential key is the same for any case and spacing of the code', ({
    assert,
  }) => {
    assert.equal(
      LimiterKey.credential('turma', '  ab12cd '),
      LimiterKey.credential('turma', 'AB12CD'),
    )
  })

  test('the credential key never holds the credential in clear text, and carries the kind', ({
    assert,
  }) => {
    const key = LimiterKey.credential('convite', 'abc123.s3cr3t')

    assert.match(key ?? '', /^credential:convite:[0-9a-f]{64}$/)
    assert.notInclude(key ?? '', 's3cr3t')
    assert.notEqual(key, LimiterKey.credential('turma', 'abc123.s3cr3t'))
  })

  test('without a usable credential there is no per-credential key', ({
    assert,
  }) => {
    assert.isNull(LimiterKey.credential('turma', undefined))
    assert.isNull(LimiterKey.credential('turma', 42))
    assert.isNull(LimiterKey.credential('turma', '   '))
  })
})

test.group('start/limiter.base > LimiterKey.ip (unit)', () => {
  test('two addresses of the same IPv6 /64 share one bucket', ({ assert }) => {
    assert.equal(LimiterKey.ip('2001:db8::1'), LimiterKey.ip('2001:db8::2'))
    assert.equal(
      LimiterKey.ip('2001:db8::1'),
      LimiterKey.ip('2001:0db8:0000:0000:ffff:ffff:ffff:ffff'),
    )
    assert.equal(LimiterKey.ip('2001:db8::1'), 'ip_2001:db8:0:0::/64')
  })

  test('another IPv6 /64 is another bucket', ({ assert }) => {
    assert.notEqual(
      LimiterKey.ip('2001:db8::1'),
      LimiterKey.ip('2001:db8:0:1::1'),
    )
  })

  test('IPv4 keeps its own bucket, and IPv4-mapped IPv6 is the same one', ({
    assert,
  }) => {
    assert.equal(LimiterKey.ip('10.0.0.1'), 'ip_10.0.0.1')
    assert.equal(LimiterKey.ip('::ffff:10.0.0.1'), 'ip_10.0.0.1')
    assert.notEqual(LimiterKey.ip('10.0.0.1'), LimiterKey.ip('10.0.0.2'))
  })
})

test.group('start/limiter.base > ThrottleRule (unit)', () => {
  test('the anonymous write blocks the address that loops, not just the window', ({
    assert,
  }) => {
    assert.deepInclude(
      ThrottleRule.anonymousWrite(undefined, '10.0.0.1').toJSON(),
      {
        requests: 30,
        duration: '10 minutes',
        blockDuration: '15 mins',
      },
    )
  })

  test('the anonymous write with a session keeps the same ceiling', ({
    assert,
  }) => {
    assert.deepInclude(
      ThrottleRule.anonymousWrite({ id: 'u1' }, '10.0.0.1').toJSON(),
      {
        requests: 30,
        duration: '10 minutes',
      },
    )
  })

  test('the costly quota is per minute, with or without a session', ({
    assert,
  }) => {
    for (const user of [{ id: 'u1' }, undefined]) {
      assert.deepInclude(ThrottleRule.costly('ai', user, '10.0.0.1').toJSON(), {
        requests: 10,
        duration: '1 minute',
      })
    }
  })

  test('each costly scope is its own policy, so quotas never share a counter', ({
    assert,
  }) => {
    assert.equal(CostlyThrottle.define('ai').name, 'costly_aiThrottle')
    assert.equal(costlyThrottle.name, 'costly_sharedThrottle')
    assert.equal(anonymousWriteThrottle.name, 'anonymousWriteThrottle')
  })

  test('the shared scope is reserved, so no second policy splits its counter', ({
    assert,
  }) => {
    assert.throws(() => CostlyThrottle.define('shared'), /reserved/)
  })
})

/**
 * The password check of the own account counts only the wrong password, in the sign-in budget of the
 * account (DECISIONS.md #989), over the memory store: the spec holds the counting, not the database.
 */
test.group('start/limiter.base > PasswordAttempts (unit)', () => {
  const memory = () =>
    new LimiterManager({
      default: 'memory',
      stores: { memory: stores.memory({}) },
    })
  const budget = (manager: ReturnType<typeof memory>) =>
    manager.use({ ...ThrottleRule.ACCOUNT_BUDGET })
  const right = () => Promise.resolve('ok')
  const wrong = () => Promise.resolve('CURRENT_PASSWORD_INVALID')
  const missed = (result: string) => result === 'CURRENT_PASSWORD_INVALID'

  test('the key is the sign-in bucket of the account, under the sign-in policy name', ({
    assert,
  }) => {
    assert.equal(
      LimiterKey.passwordCheck('u1'),
      `signInAccount_${LimiterKey.accountOf('u1')}`,
    )
    assert.equal(signInAccountThrottle.name, 'signInAccountThrottle')
  })

  test('25 edits with the right password pass and spend nothing', async ({
    assert,
  }) => {
    const manager = memory()
    const attempts = new PasswordAttempts(manager)
    for (let edit = 0; edit < 25; edit++) {
      const [throttled, result] = await attempts.penalize(
        'u1',
        'senha',
        right,
        missed,
      )
      assert.isNull(throttled)
      assert.equal(result, 'ok')
    }
    assert.isNull(await budget(manager).get(LimiterKey.passwordCheck('u1')))
  })

  test('a wrong password spends one of the account budget and still answers its refusal', async ({
    assert,
  }) => {
    const manager = memory()
    const attempts = new PasswordAttempts(manager)

    const [throttled, result] = await attempts.penalize(
      'u1',
      'senha',
      wrong,
      missed,
    )

    assert.isNull(throttled)
    assert.equal(result, 'CURRENT_PASSWORD_INVALID')
    const counted = await budget(manager).get(LimiterKey.passwordCheck('u1'))
    assert.equal(counted?.consumed, 1)
    assert.isNull(await budget(manager).get(LimiterKey.passwordCheck('u2')))
  })

  test('with the budget gone the check is 429 without running', async ({
    assert,
  }) => {
    const manager = memory()
    const attempts = new PasswordAttempts(manager)
    for (let miss = 0; miss < ThrottleRule.ACCOUNT_BUDGET.requests; miss++)
      await attempts.penalize('u1', 'senha', wrong, missed)

    let ran = false
    const [throttled, result] = await attempts.penalize(
      'u1',
      'senha',
      () => {
        ran = true
        return right()
      },
      missed,
    )

    assert.instanceOf(throttled, errors.E_TOO_MANY_REQUESTS)
    assert.equal(throttled?.status, 429)
    assert.isNull(result)
    assert.isFalse(ran)
  })

  test('with the budget gone, an edit without currentPassword runs; with it, 429', async ({
    assert,
  }) => {
    const manager = memory()
    const attempts = new PasswordAttempts(manager)
    for (let miss = 0; miss < ThrottleRule.ACCOUNT_BUDGET.requests; miss++)
      await attempts.penalize('u1', 'senha', wrong, missed)

    const [free, result] = await attempts.penalize(
      'u1',
      undefined,
      right,
      missed,
    )
    assert.isNull(free)
    assert.equal(result, 'ok')
    const [throttled] = await attempts.penalize('u1', 'senha', right, missed)
    assert.instanceOf(throttled, errors.E_TOO_MANY_REQUESTS)
  })

  test('a failure that is not the password rethrows and is not swallowed', async ({
    assert,
  }) => {
    const attempts = new PasswordAttempts(memory())

    await assert.rejects(
      () =>
        attempts.penalize(
          'u1',
          'senha',
          () => Promise.reject(new Error('db')),
          missed,
        ),
      'db',
    )
  })

  test('the account budget is the sign-in one: 20 an hour, blocked for 10 minutes', ({
    assert,
  }) => {
    assert.deepInclude(ThrottleRule.signInAccount('signin-user:u1').toJSON(), {
      requests: 20,
      duration: '1 hour',
      blockDuration: '10 mins',
    })
  })
})
