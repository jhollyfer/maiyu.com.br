import { test } from '@japa/runner'

import { Ordering } from '#domain/shared/ordering.value-object'

const CURRENT = ['a', 'b', 'c']

test.group('domain > ordering (unit)', () => {
  test('the whole list in a new order becomes the positions by index', ({
    assert,
  }) => {
    const ordering = Ordering.of(CURRENT, ['c', 'a', 'b'])

    assert.isTrue(ordering.isRight())
    if (ordering.isLeft()) return
    assert.deepEqual(ordering.value.positions(), [
      { id: 'c', position: 0 },
      { id: 'a', position: 1 },
      { id: 'b', position: 2 },
    ])
  })

  test('a repeated id is refused with the repeated ones', ({ assert }) => {
    const ordering = Ordering.of(CURRENT, ['a', 'b', 'c', 'a'])

    assert.deepEqual(ordering.value, {
      code: 'ORDERING_REPEATED',
      ids: ['a'],
    })
  })

  test('an id of another parent is refused with the foreign ones', ({
    assert,
  }) => {
    const ordering = Ordering.of(CURRENT, ['a', 'b', 'c', 'z'])

    assert.deepEqual(ordering.value, { code: 'ORDERING_FOREIGN', ids: ['z'] })
  })

  test('a list without every child is refused with the missing ones', ({
    assert,
  }) => {
    const ordering = Ordering.of(CURRENT, ['c', 'a'])

    assert.deepEqual(ordering.value, { code: 'ORDERING_MISSING', ids: ['b'] })
  })
})
