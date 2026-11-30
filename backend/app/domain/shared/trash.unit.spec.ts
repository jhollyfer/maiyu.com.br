import { test } from '@japa/runner'

import { Trash } from '#domain/shared/trash.value-object'

const AT = new Date('2026-01-01T12:00:00.000Z')

test.group('domain > trash (unit)', () => {
  test('a live record is not archived and archives at the given instant', ({
    assert,
  }) => {
    const live = Trash.live()

    const archived = live.archive(AT)

    assert.isFalse(live.archived)
    assert.isTrue(archived.isRight())
    if (archived.isLeft()) return
    assert.isTrue(archived.value.archived)
    assert.equal(archived.value.deletedAt?.getTime(), AT.getTime())
    assert.isNull(live.deletedAt, 'the transition does not change the source')
  })

  test('an archived record refuses a second archive and keeps its first instant', ({
    assert,
  }) => {
    const archived = Trash.restore(AT)

    const again = archived.archive(new Date('2026-02-01T00:00:00.000Z'))

    assert.deepEqual(again.value, { code: 'TRASH_ALREADY_ARCHIVED' })
    assert.equal(archived.deletedAt?.getTime(), AT.getTime())
  })

  test('unarchive clears the instant, and a live record refuses it', ({
    assert,
  }) => {
    const restored = Trash.restore(AT).unarchive()
    const refused = Trash.live().unarchive()

    assert.isTrue(restored.isRight())
    if (restored.isLeft()) return
    assert.isFalse(restored.value.archived)
    assert.deepEqual(refused.value, { code: 'TRASH_NOT_ARCHIVED' })
  })

  test('only an archived record is deletable', ({ assert }) => {
    assert.isTrue(Trash.restore(AT).deletable().isRight())
    assert.deepEqual(Trash.live().deletable().value, {
      code: 'TRASH_NOT_ARCHIVED',
    })
  })

  test('two trashes are equal by their instant', ({ assert }) => {
    assert.isTrue(Trash.restore(AT).equals(Trash.restore(new Date(AT))))
    assert.isTrue(Trash.live().equals(Trash.restore(null)))
    assert.isFalse(Trash.live().equals(Trash.restore(AT)))
  })
})
