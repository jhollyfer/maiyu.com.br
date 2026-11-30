import { test } from '@japa/runner'

import { Gallery } from '#domain/shared/gallery.value-object'

test.group('domain > gallery (unit)', () => {
  test('keeps the order received and drops the repetition, keeping the first', ({
    assert,
  }) => {
    const gallery = Gallery.create(['b', 'a', 'b', 'c'])

    assert.deepEqual(gallery.toArray(), ['b', 'a', 'c'])
  })

  test('the same files in another order are another gallery', ({ assert }) => {
    assert.isTrue(Gallery.create(['a', 'b']).equals(Gallery.create(['a', 'b'])))
    assert.isFalse(
      Gallery.create(['a', 'b']).equals(Gallery.create(['b', 'a'])),
    )
  })

  test('each file goes to the pivot with its index as the position', ({
    assert,
  }) => {
    assert.deepEqual(Gallery.create(['b', 'a']).positions(), [
      { id: 'b', position: 0 },
      { id: 'a', position: 1 },
    ])
  })

  test('toArray is a copy: changing it does not change the gallery', ({
    assert,
  }) => {
    const gallery = Gallery.create(['a'])

    gallery.toArray().push('b')

    assert.deepEqual(gallery.toArray(), ['a'])
  })
})
