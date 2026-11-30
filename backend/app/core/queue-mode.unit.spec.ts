import { test } from '@japa/runner'

import QueueMode from '#core/queue-mode'

test.group('core > queue-mode (unit)', () => {
  test('without SMTP or Redis the queue runs synchronously', ({ assert }) => {
    const config = QueueMode.adapters(undefined, '')

    assert.equal(config.default, 'sync')
    assert.sameMembers(Object.keys(config.adapters), ['sync'])
  })

  test('SMTP without Redis uses the database as the persistent queue', ({
    assert,
  }) => {
    const config = QueueMode.adapters('  ', 'mail.internal')

    assert.equal(config.default, 'database')
    assert.sameMembers(Object.keys(config.adapters), ['sync', 'database'])
  })

  test('a configured Redis connection keeps priority over the database', ({
    assert,
  }) => {
    const config = QueueMode.adapters(
      'redis://cache.internal:6379',
      'mail.internal',
    )

    assert.equal(config.default, 'redis')
    assert.sameMembers(Object.keys(config.adapters), ['sync', 'redis'])
  })
})
