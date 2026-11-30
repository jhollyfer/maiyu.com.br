import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

import i18nManager from '@adonisjs/i18n/services/main'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'

import { BASE_LOCALE, z, type Either } from '@maiyu/shared'

import { Gallery } from '#domain/shared/gallery.value-object'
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
import Positions, { type PivotScope } from '#repositories/shared/positions'
import { insideHttpContext } from '#tests/http-context-fixtures'

const i18n = i18nManager.locale(BASE_LOCALE)
const ITEMS = 'positions_spec_items'
const PIVOT = 'positions_spec_item_storage'
const Ids = z.array(z.object({ id: z.string() }))
/** What the race answers while the use case is still blocked. */
const WAITING = 'waiting'

/** The gallery pivot of `itemId`, as a project names it: `<resource>_id` and `storage_id`. */
function galleryOf(itemId: string): PivotScope {
  return {
    table: PIVOT,
    parentColumn: 'item_id',
    parentId: itemId,
    itemColumn: 'storage_id',
  }
}

/** Saves the gallery the way a repository does: the whole list, in one transaction. */
async function saveGallery(itemId: string, ids: ReadonlyArray<string>) {
  await db.transaction((trx) =>
    Positions.replacePivot(
      trx,
      galleryOf(itemId),
      Gallery.create(ids).positions(),
    ),
  )
}

/**
 * An ordered child as a project writes one (`_standards/backend.md` §4.7): `position integer NOT
 * NULL` and the index `(<parent>, position)`. The kit has no ordered resource of its own, so the
 * spec owns the table and drops it when the group ends.
 */
class ItemStore implements ReorderStore {
  async reorder(
    parentId: string,
    decide: ReorderDecision,
  ): Promise<Either<OrderingFact, Ordering> | null> {
    const scope = { table: ITEMS, parentColumn: 'parent_id', parentId }

    return db.transaction(async (trx) => {
      // The lock comes before the read: what `decide` sees is what the write finds.
      await Positions.lock(trx, scope)

      const rows: unknown = await trx
        .from(ITEMS)
        .where('parent_id', parentId)
        .select('id')
      const current = Ids.parse(rows).map((row) => row.id)
      if (current.length === 0) return null

      const ordering = decide(current)
      if (ordering.isRight())
        await Positions.reorder(trx, scope, ordering.value.positions())

      return ordering
    })
  }

  /** The children as every listing reads them: `position`, then `id`. */
  async listed(parentId: string): Promise<string[]> {
    const rows: unknown = await db
      .from(ITEMS)
      .where('parent_id', parentId)
      .orderBy(Positions.ORDER.map((column) => ({ column })))
      .select('id')

    return Ids.parse(rows).map((row) => row.id)
  }

  /** `count` children at positions `0..count-1`, in the order returned. */
  async seed(parentId: string, count: number): Promise<string[]> {
    const rows = Array.from({ length: count }, (_, position) => ({
      id: randomUUID(),
      parent_id: parentId,
      position,
    }))
    await db.table(ITEMS).multiInsert(rows)

    return rows.map((row) => row.id)
  }
}

class ItemReorder extends ReorderUseCaseBase<ReadonlyArray<string>> {
  protected readonly logTag = '[items > reorder][error]'

  constructor(protected readonly repository: ItemStore) {
    super()
  }

  protected notFound(): HTTPException {
    return HTTPException.NotFound(
      i18n.t('errors.not_found'),
      'PARENT_NOT_FOUND',
    )
  }

  protected refused(fact: OrderingFact): HTTPException {
    return OrderingRefusal.http(fact, i18n)
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      i18n.t('errors.internal'),
      'ITEM_REORDER_ERROR',
    )
  }

  protected output(): Promise<ReadonlyArray<string>> {
    return Promise.resolve([])
  }
}

test.group('repositories > positions (e2e)', (group) => {
  group.setup(async () => {
    await db.rawQuery(
      `create table if not exists ${ITEMS} (
         id uuid primary key,
         parent_id uuid not null,
         position integer not null
       )`,
    )
    await db.rawQuery(
      `create index if not exists ${ITEMS}_parent_position_index on ${ITEMS} (parent_id, position)`,
    )

    return async () => {
      await db.rawQuery(`drop table if exists ${ITEMS}`)
    }
  })
  group.each.setup(async () => {
    await db.rawQuery(`truncate ${ITEMS}`)
  })
  insideHttpContext(group)

  test('PATCH /reorder with the whole list: saving [c, a, b] reads [c, a, b]', async ({
    assert,
  }) => {
    const store = new ItemStore()
    const parent = randomUUID()
    const seeded = await store.seed(parent, 3)
    const rotated = [...seeded.slice(2), ...seeded.slice(0, 2)]

    const result = await new ItemReorder(store).execute({
      parentId: parent,
      ids: rotated,
    })

    assert.isTrue(result.isRight())
    assert.deepEqual(await store.listed(parent), rotated)
  })

  test('the rows of another parent do not move, even when the list names them', async ({
    assert,
  }) => {
    const store = new ItemStore()
    const parent = randomUUID()
    const other = randomUUID()
    const own = await store.seed(parent, 2)
    const foreign = await store.seed(other, 2)

    // Straight to the writer, past `Ordering`: the parent in the `where` is the last barrier.
    await db.transaction((trx) =>
      Positions.reorder(
        trx,
        { table: ITEMS, parentColumn: 'parent_id', parentId: parent },
        [...foreign].reverse().map((id, position) => ({ id, position })),
      ),
    )

    assert.deepEqual(await store.listed(other), foreign)
    assert.deepEqual(await store.listed(parent), own)
  })

  test('a repeated, a missing and a foreign id are 422 and the stored order stays', async ({
    assert,
  }) => {
    const store = new ItemStore()
    const parent = randomUUID()
    const own = await store.seed(parent, 3)
    const foreign = await store.seed(randomUUID(), 1)
    const reversed = own.toReversed()

    for (const [ids, code] of [
      [[...reversed, ...reversed.slice(0, 1)], 'ORDERING_REPEATED'],
      [reversed.slice(1), 'ORDERING_MISSING'],
      [[...reversed, ...foreign], 'ORDERING_FOREIGN'],
    ] as const) {
      const result = await new ItemReorder(store).execute({
        parentId: parent,
        ids,
      })

      assert.deepInclude(result.value, { status: 422, code })
    }
    assert.deepEqual(await store.listed(parent), own)
  })

  test('rows that share a position are read in `id` order', async ({
    assert,
  }) => {
    const store = new ItemStore()
    const parent = randomUUID()
    const ids = await store.seed(parent, 3)
    await db.from(ITEMS).where('parent_id', parent).update({ position: 0 })

    assert.deepEqual(await store.listed(parent), ids.toSorted())
  })

  test('a parent the request does not reach is 404', async ({ assert }) => {
    const result = await new ItemReorder(new ItemStore()).execute({
      parentId: randomUUID(),
      ids: [randomUUID()],
    })

    assert.deepInclude(result.value, { status: 404, code: 'PARENT_NOT_FOUND' })
  })

  test('a child born while another write holds the order is seen: the stale list is 422, not a repeated position', async ({
    assert,
  }) => {
    const store = new ItemStore()
    const parent = randomUUID()
    const seeded = await store.seed(parent, 3)
    const born = randomUUID()
    const scope = { table: ITEMS, parentColumn: 'parent_id', parentId: parent }

    // Another request holds the parent's order and inserts a child it has not committed yet.
    const holder = await db.transaction()
    const reorder = new ItemReorder(store)
    let waited: unknown = null
    let pending: ReturnType<ItemReorder['execute']> | null = null

    // The holder always ends, or its open transaction would block the group's teardown.
    try {
      await Positions.lock(holder, scope)
      await holder
        .table(ITEMS)
        .insert({ id: born, parent_id: parent, position: 3 })

      pending = reorder.execute({ parentId: parent, ids: seeded.toReversed() })
      waited = await Promise.race([pending, delay(150, WAITING)])
    } finally {
      await holder.commit()
    }
    const result = await pending

    assert.equal(
      waited,
      WAITING,
      'the reorder waits for the order lock before it reads',
    )
    assert.deepInclude(result?.value, {
      status: 422,
      code: 'ORDERING_MISSING',
    })
    assert.deepEqual(await store.listed(parent), [...seeded, born])
  })

  test('an empty list writes nothing and does not fail', async ({ assert }) => {
    await assert.doesNotReject(() =>
      db.transaction((trx) =>
        Positions.reorder(
          trx,
          { table: ITEMS, parentColumn: 'parent_id', parentId: randomUUID() },
          [],
        ),
      ),
    )
  })
})

/**
 * The gallery pivot (`_standards/domain.md` §3): `position integer not null` and
 * `unique(<resource>_id, storage_id)`. The spec's `storage_id` is a plain uuid, without the foreign
 * key to `storages` a project declares: what is measured here is the order, and a real key would
 * be one more column for `storage.references.e2e.spec.ts` to find while this table exists.
 */
test.group('repositories > positions > gallery pivot (e2e)', (group) => {
  group.setup(async () => {
    await db.rawQuery(
      `create table if not exists ${PIVOT} (
         id uuid primary key default gen_random_uuid(),
         item_id uuid not null,
         storage_id uuid not null,
         position integer not null,
         unique (item_id, storage_id)
       )`,
    )

    return async () => {
      await db.rawQuery(`drop table if exists ${PIVOT}`)
    }
  })
  group.each.setup(async () => {
    await db.rawQuery(`truncate ${PIVOT}`)
  })

  test('saving [b, a] reads [b, a]', async ({ assert }) => {
    const item = randomUUID()
    const sorted = [randomUUID(), randomUUID()].toSorted()

    await saveGallery(item, sorted.toReversed())

    assert.deepEqual(
      await Positions.pivotIds(db.connection(), galleryOf(item)),
      sorted.toReversed(),
    )
  })

  test('sending the array again replaces the gallery in the new order', async ({
    assert,
  }) => {
    const item = randomUUID()
    const photos = [randomUUID(), randomUUID(), randomUUID()]
    await saveGallery(item, photos)

    await saveGallery(item, photos.slice(0, 2).toReversed())

    assert.deepEqual(
      await Positions.pivotIds(db.connection(), galleryOf(item)),
      photos.slice(0, 2).toReversed(),
    )
  })

  test('the same file twice is one photo, at the first place it appears', async ({
    assert,
  }) => {
    const item = randomUUID()
    const photos = [randomUUID(), randomUUID()]

    await saveGallery(item, [...photos, ...photos])

    assert.deepEqual(
      await Positions.pivotIds(db.connection(), galleryOf(item)),
      photos,
    )
  })

  test('an empty array empties the gallery, and the gallery of another item stays', async ({
    assert,
  }) => {
    const item = randomUUID()
    const other = randomUUID()
    const photos = [randomUUID(), randomUUID()]
    await saveGallery(item, photos)
    await saveGallery(other, photos)

    await saveGallery(item, [])

    assert.deepEqual(
      await Positions.pivotIds(db.connection(), galleryOf(item)),
      [],
    )
    assert.deepEqual(
      await Positions.pivotIds(db.connection(), galleryOf(other)),
      photos,
    )
  })

  test('rows that predate the column (all at 0) are read in a stable order', async ({
    assert,
  }) => {
    const item = randomUUID()
    const photos = [randomUUID(), randomUUID(), randomUUID()]
    await db.table(PIVOT).multiInsert(
      photos.map((photo) => ({
        item_id: item,
        storage_id: photo,
        position: 0,
      })),
    )

    assert.deepEqual(
      await Positions.pivotIds(db.connection(), galleryOf(item)),
      photos.toSorted(),
    )
  })

  test('two saves of the same gallery at once leave one whole list, never a mix', async ({
    assert,
  }) => {
    const shared = randomUUID()
    const one = [shared, randomUUID(), randomUUID()]
    const other = [randomUUID(), shared, randomUUID(), randomUUID()]

    for (let round = 0; round < 15; round += 1) {
      const item = randomUUID()

      // Neither rejects: without the lock both delete, both insert, and the shared photo breaks
      // the `unique`, or the two lists interleave at positions 0, 0, 1, 1.
      await Promise.all([saveGallery(item, one), saveGallery(item, other)])

      const stored = await Positions.pivotIds(db.connection(), galleryOf(item))
      assert.oneOf(JSON.stringify(stored), [
        JSON.stringify(one),
        JSON.stringify(other),
      ])
      const positions: unknown = await db
        .from(PIVOT)
        .where('item_id', item)
        .orderBy('position')
        .select('position')
      assert.deepEqual(
        z.array(z.object({ position: z.number() })).parse(positions),
        stored.map((_, position) => ({ position })),
      )
    }
  })
})
