import { test } from '@japa/runner'

import { SessionFields } from '#core/session-fields'

const STORED = {
  password: 'hash',
  platformRole: 'USER',
  email: 'ana@mail.com',
  phone: null,
  status: 'ACTIVE',
  name: 'Ana',
}

test.group('core > session fields (unit)', () => {
  test('a field outside the list changes nothing', ({ assert }) => {
    const renamed = { ...STORED, name: 'Ana Maria' }

    assert.deepEqual(SessionFields.changed(STORED, renamed), [])
  })

  test('the changed session fields come out in the order of the list', ({
    assert,
  }) => {
    assert.deepEqual(
      SessionFields.changed(STORED, {
        ...STORED,
        status: 'INACTIVE',
        phone: '+5597991234567',
        password: 'other',
      }),
      ['password', 'phone', 'status'],
    )
  })
})
