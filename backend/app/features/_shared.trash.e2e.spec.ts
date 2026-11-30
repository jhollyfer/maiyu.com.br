import i18nManager from '@adonisjs/i18n/services/main'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import {
  BASE_LOCALE,
  PLATFORM_ROLE,
  left,
  right,
  type Either,
  z,
} from '@maiyu/shared'

import { TenantScope } from '#core/tenant-scope'
import { Trash } from '#domain/shared/trash.value-object'
import HTTPException from '#exceptions/http.exception'
import {
  TRASH_ACTION,
  TrashUseCaseBase,
  type TrashAction,
  type TrashStore,
} from '#features/_shared.trash.base'
import Storage from '#models/storage'
import TenantScoped from '#repositories/shared/tenant-scoped'
import { ClockFake } from '#services/clock/clock.fake'
import {
  insideHttpContext,
  scopedHttpContext,
} from '#tests/http-context-fixtures'
import { resetDatabase } from '#tests/http-fixtures'
import { ROLE_FIXTURES } from '#tests/role-fixtures'
import { storageRow } from '#tests/storages-fixtures'
import { Tenants } from '#tests/tenants-fixtures'

const i18n = i18nManager.locale(BASE_LOCALE)
const NOW = DateTime.fromISO('2026-03-01T10:00:00.000Z', { zone: 'utc' })
const ARCHIVED_AT = DateTime.fromISO('2026-02-01T00:00:00.000Z', {
  zone: 'utc',
})

/**
 * The trash base over Postgres, on the kit's tenant-owned table with `deleted_at` (`storages`), so
 * it stands in for a project resource. What is measured is the row, not the answer: a success that
 * left the row as it was, or a row of another tenant (or of a child) that moved, is the bug.
 */
class Item {
  private constructor(
    readonly id: string,
    private trash: Trash,
  ) {}

  static restore(id: string, deletedAt: Date | null): Item {
    return new Item(id, Trash.restore(deletedAt))
  }

  get deletedAt(): Date | null {
    return this.trash.deletedAt
  }

  archive(at: Date): Either<{ readonly code: 'ITEM_ARCHIVED' }, Item> {
    const moved = this.trash.archive(at)
    if (moved.isLeft()) return left({ code: 'ITEM_ARCHIVED' })
    this.trash = moved.value

    return right(this)
  }

  unarchive(): Either<{ readonly code: 'ITEM_LIVE' }, Item> {
    const moved = this.trash.unarchive()
    if (moved.isLeft()) return left({ code: 'ITEM_LIVE' })
    this.trash = moved.value

    return right(this)
  }

  deletable(): Either<{ readonly code: 'ITEM_LIVE' }, Item> {
    if (this.trash.deletable().isLeft()) return left({ code: 'ITEM_LIVE' })

    return right(this)
  }
}

const Deleted = z.array(z.object({ id: z.string() }))

/**
 * A Lucid store as a project writes one, through `TenantScoped.writable` (`backend.md` §4.14). The
 * base always asks both sides of the trash, so the lookup applies no trash scope. The spec points
 * `column` at one that does not exist, and `vanish` removes the row right before the delete.
 */
class ItemStore implements TrashStore<Item> {
  column = 'deleted_at'
  vanish = false

  async findWritable(id: string): Promise<Item | null> {
    const row = await TenantScoped.writable(Storage.query())
      .where('id', id)
      .first()
    if (!row) return null

    return Item.restore(row.id, row.deletedAt?.toJSDate() ?? null)
  }

  async save(item: Item): Promise<void> {
    await TenantScoped.writable(Storage.query())
      .where('id', item.id)
      .update({ [this.column]: item.deletedAt?.toISOString() ?? null })
  }

  async delete(item: Item): Promise<boolean> {
    if (this.vanish) await db.from('storages').where('id', item.id).delete()

    const rows: unknown = await TenantScoped.writable(Storage.query())
      .where('id', item.id)
      .delete()
      .returning(['id'])

    return Deleted.parse(rows).length > 0
  }
}

class ItemTrash extends TrashUseCaseBase<Item, string | null> {
  protected readonly logTag = '[items > trash][error]'

  constructor(
    protected readonly action: TrashAction,
    protected readonly repository: ItemStore,
    protected readonly clock: ClockFake,
  ) {
    super()
  }

  protected notFound(): HTTPException {
    return HTTPException.NotFound(i18n.t('errors.not_found'), 'ITEM_NOT_FOUND')
  }

  protected conflict(): HTTPException {
    return HTTPException.Conflict(i18n.t('errors.internal'), 'ITEM_CONFLICT')
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      i18n.t('errors.internal'),
      'ITEM_TRASH_ERROR',
    )
  }

  protected output(item: Item): string | null {
    if (this.action === TRASH_ACTION.DELETE) return null

    return item.id
  }
}

function trashOf(action: TrashAction, store = new ItemStore()) {
  return { store, useCase: new ItemTrash(action, store, new ClockFake(NOW)) }
}

/** The staff scope of `tenantId`, reading the children it is given. */
function staffOf(tenantId: string, childIds: Array<string> = []): TenantScope {
  return TenantScope.ofAccess({
    id: 'staff',
    platformRole: PLATFORM_ROLE.USER,
    tenant: { id: tenantId, cityId: 'c1', role: ROLE_FIXTURES.staff, childIds },
  })
}

/** `undefined` when the row is gone, `null` when it is live, the instant when it is archived. */
async function deletedAtOf(id: string): Promise<number | null | undefined> {
  const row = await Storage.find(id)
  if (!row) return undefined

  return row.deletedAt?.toMillis() ?? null
}

test.group('features > trash base (e2e)', (group) => {
  group.each.setup(() => resetDatabase())
  insideHttpContext(group)
  const within = scopedHttpContext(group)

  test('archive, unarchive and delete reach the row of the own tenant', async ({
    assert,
  }) => {
    const tenant = await Tenants.create()
    const row = await storageRow({ tenantId: tenant.id })
    await within(staffOf(tenant.id))

    await trashOf(TRASH_ACTION.ARCHIVE).useCase.execute({ id: row.id })
    assert.equal(await deletedAtOf(row.id), NOW.toMillis())

    await trashOf(TRASH_ACTION.UNARCHIVE).useCase.execute({ id: row.id })
    assert.isNull(await deletedAtOf(row.id))

    await trashOf(TRASH_ACTION.ARCHIVE).useCase.execute({ id: row.id })
    const removed = await trashOf(TRASH_ACTION.DELETE).useCase.execute({
      id: row.id,
    })
    assert.isTrue(removed.isRight())
    assert.isUndefined(await deletedAtOf(row.id))
  })

  test("another tenant's row is 404 on every action and does not move", async ({
    assert,
  }) => {
    const owner = await Tenants.create()
    const live = await storageRow({ tenantId: owner.id })
    const archived = await storageRow({
      tenantId: owner.id,
      deletedAt: ARCHIVED_AT,
    })
    await within(staffOf((await Tenants.create()).id))

    for (const [action, id] of [
      [TRASH_ACTION.ARCHIVE, live.id],
      [TRASH_ACTION.UNARCHIVE, archived.id],
      [TRASH_ACTION.DELETE, archived.id],
    ] as const) {
      assert.deepInclude(
        (await trashOf(action).useCase.execute({ id })).value,
        {
          status: 404,
          code: 'ITEM_NOT_FOUND',
        },
      )
    }
    assert.isNull(await deletedAtOf(live.id))
    assert.equal(await deletedAtOf(archived.id), ARCHIVED_AT.toMillis())
  })

  test("a parent tenant reads its child's row and never archives nor deletes it", async ({
    assert,
  }) => {
    const parent = await Tenants.create()
    const child = await Tenants.create({ parentId: parent.id })
    const live = await storageRow({ tenantId: child.id })
    const archived = await storageRow({
      tenantId: child.id,
      deletedAt: ARCHIVED_AT,
    })
    await within(staffOf(parent.id, [child.id]))

    assert.isNotNull(
      await TenantScoped.readable(Storage.query()).where('id', live.id).first(),
      'the parent reads the row',
    )
    for (const [action, id] of [
      [TRASH_ACTION.ARCHIVE, live.id],
      [TRASH_ACTION.DELETE, archived.id],
    ] as const) {
      assert.deepInclude(
        (await trashOf(action).useCase.execute({ id })).value,
        {
          status: 404,
          code: 'ITEM_NOT_FOUND',
        },
      )
    }
    assert.isNull(await deletedAtOf(live.id))
    assert.equal(await deletedAtOf(archived.id), ARCHIVED_AT.toMillis())
  })

  test('a live row is not deleted: 409 and the row stays', async ({
    assert,
  }) => {
    const tenant = await Tenants.create()
    const row = await storageRow({ tenantId: tenant.id })
    await within(staffOf(tenant.id))

    const result = await trashOf(TRASH_ACTION.DELETE).useCase.execute({
      id: row.id,
    })

    assert.deepInclude(result.value, { status: 409, code: 'ITEM_CONFLICT' })
    assert.isNull(await deletedAtOf(row.id))
  })

  test('a delete that finds no row any more is 404, never 204', async ({
    assert,
  }) => {
    const tenant = await Tenants.create()
    const row = await storageRow({
      tenantId: tenant.id,
      deletedAt: ARCHIVED_AT,
    })
    await within(staffOf(tenant.id))
    const store = new ItemStore()
    store.vanish = true

    const result = await trashOf(TRASH_ACTION.DELETE, store).useCase.execute({
      id: row.id,
    })

    assert.deepInclude(result.value, { status: 404, code: 'ITEM_NOT_FOUND' })
  })

  test('a write the database refuses is 500 and the row is unchanged', async ({
    assert,
  }) => {
    const tenant = await Tenants.create()
    const row = await storageRow({ tenantId: tenant.id })
    await within(staffOf(tenant.id))
    const store = new ItemStore()
    store.column = 'no_such_column'

    const result = await trashOf(TRASH_ACTION.ARCHIVE, store).useCase.execute({
      id: row.id,
    })

    assert.deepInclude(result.value, { status: 500, code: 'ITEM_TRASH_ERROR' })
    assert.isNull(await deletedAtOf(row.id))
  })
})
