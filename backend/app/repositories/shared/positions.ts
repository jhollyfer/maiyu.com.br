import type {
  QueryClientContract,
  TransactionClientContract,
} from '@adonisjs/lucid/types/database'

import { z, type Merge } from '@maiyu/shared'

import type { Position } from '#domain/shared/ordering.value-object'

/**
 * Which rows are being ordered: those of one parent in one table. `keyColumn` is the column the
 * `id` of each `Position` matches, the child's own `id` unless said otherwise.
 */
export type PositionScope = {
  readonly table: string
  readonly parentColumn: string
  readonly parentId: string
  readonly keyColumn?: string
}

/**
 * The pivot of an ordered relation (a gallery, `<resource>_storage`): `itemColumn` holds the id of
 * the related row, `storage_id` in a gallery.
 */
export type PivotScope = Merge<
  Omit<PositionScope, 'keyColumn'>,
  { readonly itemColumn: string }
>

const PivotItems = z.array(z.object({ item: z.string() }))

/**
 * The writing of a user-chosen order (`_standards/backend.md` §4.7, "Ordem escolhida pelo usuário"):
 * `position integer NOT NULL`, rewritten as the index of the whole list, inside the transaction of
 * the repository. Generic in the table, so the `PATCH /reorder` of any resource writes the same
 * way; the list was already checked by `Ordering.of` (whole, without repetition, all of this
 * parent), so here it is only written.
 *
 * It takes the transaction client and not any client, as `LucidMapping.findUnderUniqueLock`: the
 * order is one write, and whoever calls it writes the parent in the same transaction. The tenant is
 * not here: the parent id already scopes the rows, and the use case reached the parent through its
 * own scoped repository.
 */
export default class Positions {
  /** The listing order of an ordered child: `position`, with `id` breaking the tie. */
  static readonly ORDER = ['position', 'id'] as const

  /**
   * Serializes every write of one parent's order until the transaction ends
   * (`pg_advisory_xact_lock`, keyed by the table and the parent,
   * https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS, the lock
   * `LucidMapping.findUnderUniqueLock` uses). Two requests that replace the same gallery at once
   * would both delete and both insert: the lists interleave at positions 0, 0, 1, 1, or a shared
   * item breaks the `unique`. An advisory lock and not `forUpdate` on the parent row
   * (_doc-lib/lucid.md#select-query-builder, https://lucid.adonisjs.com/docs/select-query-builder):
   * it needs no parent table in the scope and does not depend on the caller having written the
   * parent first. `reorder` and `replacePivot` take it themselves; a repository calls it before
   * **reading** what it will decide on, so the read and the write see the same rows. Taking it
   * again in the same transaction is a no-op.
   */
  static async lock(
    client: TransactionClientContract,
    scope: Pick<PositionScope, 'table' | 'parentId'>,
  ): Promise<void> {
    await client.rawQuery(
      'select pg_advisory_xact_lock(hashtextextended(?, 0))',
      [`positions:${scope.table}=${scope.parentId}`],
    )
  }

  /**
   * Rewrites `position` of the parent's rows in one `UPDATE ... FROM (VALUES ...)`
   * (https://www.postgresql.org/docs/current/sql-update.html, `from_item`): one round trip whatever
   * the size of the list. The key is compared as text, so a `uuid` and a `text` key work alike.
   */
  static async reorder(
    client: TransactionClientContract,
    scope: PositionScope,
    positions: ReadonlyArray<Position>,
  ): Promise<void> {
    if (positions.length === 0) return

    await Positions.lock(client, scope)

    const values = positions.map(() => '(?, ?::integer)').join(', ')
    const bindings = positions.flatMap((entry) => [entry.id, entry.position])

    await client.rawQuery(
      `update ?? as target set position = source.position
         from (values ${values}) as source (key, position)
        where target.??::text = source.key and target.?? = ?`,
      [
        scope.table,
        ...bindings,
        scope.keyColumn ?? 'id',
        scope.parentColumn,
        scope.parentId,
      ],
    )
  }

  /**
   * Replaces the parent's pivot with the list, in order: the rows of the parent go and each item
   * comes back with its index (`Gallery.positions()`). Sending the array replaces the gallery, not
   * sending it keeps it (`_standards/domain.md` §3): whoever has no new gallery does not call this.
   * A delete and an insert, which is why the client is a transaction: a failure between the two
   * outside one would leave the gallery empty. It holds the parent's order lock, so two saves at
   * once run one after the other and the last one wins whole.
   */
  static async replacePivot(
    client: TransactionClientContract,
    scope: PivotScope,
    positions: ReadonlyArray<Position>,
  ): Promise<void> {
    await Positions.lock(client, scope)

    await client
      .from(scope.table)
      .where(scope.parentColumn, scope.parentId)
      .delete()

    if (positions.length === 0) return

    await client.table(scope.table).multiInsert(
      positions.map((entry) => ({
        [scope.parentColumn]: scope.parentId,
        [scope.itemColumn]: entry.id,
        position: entry.position,
      })),
    )
  }

  /**
   * The related ids of the parent in the order the reader sees them: `position`, then the item
   * id, which breaks the tie of rows that predate the column (`default 0` in the migration that
   * adds it).
   */
  static async pivotIds(
    client: QueryClientContract,
    scope: PivotScope,
  ): Promise<string[]> {
    const rows: unknown = await client
      .from(scope.table)
      .where(scope.parentColumn, scope.parentId)
      .orderBy([{ column: 'position' }, { column: scope.itemColumn }])
      .select({ item: scope.itemColumn })

    return PivotItems.parse(rows).map((row) => row.item)
  }
}
