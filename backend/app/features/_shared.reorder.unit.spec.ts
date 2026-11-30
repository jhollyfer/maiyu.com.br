import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import { BASE_LOCALE, type Either } from '@maiyu/shared'

import type {
  Ordering,
  OrderingFact,
} from '#domain/shared/ordering.value-object'
import HTTPException from '#exceptions/http.exception'
import { OrderingRefusal } from '#features/_shared.ordering-refusal'
import {
  ReorderUseCaseBase,
  type ReorderDecision,
  type ReorderStore,
} from '#features/_shared.reorder.base'
import { insideHttpContext } from '#tests/http-context-fixtures'

const i18n = i18nManager.locale(BASE_LOCALE)
const ALBUM = 'album-1'

/** The children of each parent, in the stored order. */
class PhotoStore implements ReorderStore {
  readonly children = new Map<string, string[]>([[ALBUM, ['a', 'b', 'c']]])
  down = false

  reorder(
    parentId: string,
    decide: ReorderDecision,
  ): Promise<Either<OrderingFact, Ordering> | null> {
    if (this.down) return Promise.reject(new Error('db down'))
    const current = this.children.get(parentId)
    if (!current) return Promise.resolve(null)

    const ordering = decide(current)
    if (ordering.isRight()) this.children.set(parentId, [...ordering.value.ids])

    return Promise.resolve(ordering)
  }
}

class PhotoReorder extends ReorderUseCaseBase<ReadonlyArray<string>> {
  protected readonly logTag = '[photos > reorder][error]'

  constructor(protected readonly repository: PhotoStore) {
    super()
  }

  protected notFound(): HTTPException {
    return HTTPException.NotFound(i18n.t('errors.not_found'), 'ALBUM_NOT_FOUND')
  }

  protected refused(fact: OrderingFact): HTTPException {
    return OrderingRefusal.http(fact, i18n)
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      i18n.t('errors.internal'),
      'PHOTO_REORDER_ERROR',
    )
  }

  protected output(ids: ReadonlyArray<string>): ReadonlyArray<string> {
    return ids
  }
}

function setup() {
  const store = new PhotoStore()

  return { store, useCase: new PhotoReorder(store) }
}

test.group('features > reorder base (unit)', (group) => {
  insideHttpContext(group)

  test('the whole list in a new order is written and answered', async ({
    assert,
  }) => {
    const { store, useCase } = setup()

    const result = await useCase.execute({
      parentId: ALBUM,
      ids: ['c', 'a', 'b'],
    })

    assert.deepEqual(result.value, ['c', 'a', 'b'])
    assert.deepEqual(store.children.get(ALBUM), ['c', 'a', 'b'])
  })

  test('a parent the request does not reach is 404 and nothing is written', async ({
    assert,
  }) => {
    const { store, useCase } = setup()

    const result = await useCase.execute({ parentId: 'other', ids: ['a'] })

    assert.deepInclude(result.value, { status: 404, code: 'ALBUM_NOT_FOUND' })
    assert.deepEqual(store.children.get(ALBUM), ['a', 'b', 'c'])
  })

  test('a repeated, a foreign and a missing id are 422 on `ids` and nothing is written', async ({
    assert,
  }) => {
    const { store, useCase } = setup()

    for (const [ids, code] of [
      [['a', 'b', 'c', 'a'], 'ORDERING_REPEATED'],
      [['a', 'b', 'c', 'z'], 'ORDERING_FOREIGN'],
      [['c', 'a'], 'ORDERING_MISSING'],
    ] as const) {
      const result = await useCase.execute({ parentId: ALBUM, ids })

      assert.deepInclude(result.value, { status: 422, code })
      assert.isTrue(result.isLeft())
      if (result.isRight()) return
      assert.property(result.value.errors, 'ids')
    }
    assert.deepEqual(store.children.get(ALBUM), ['a', 'b', 'c'])
  })

  test('a write that throws is 500, never a success', async ({ assert }) => {
    const { store, useCase } = setup()
    store.down = true

    const result = await useCase.execute({
      parentId: ALBUM,
      ids: ['c', 'b', 'a'],
    })

    assert.deepInclude(result.value, {
      status: 500,
      code: 'PHOTO_REORDER_ERROR',
    })
  })
})
