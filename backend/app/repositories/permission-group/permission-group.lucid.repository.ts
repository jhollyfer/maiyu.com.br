import { inject } from '@adonisjs/core'

import {
  PermissionCatalog,
  left,
  right,
  z,
  type Either,
  type Paginated,
  type Permission,
  type TrashedMode,
} from '@maiyu/shared'

import {
  PermissionGroupRepository,
  type PermissionGroupListCriteria,
} from './permission-group.repository.ts'

import { TransactionContext } from '#core/transaction-context'
import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import type { PermissionGroupSlugTaken } from '#domain/permission-group/permission-group.errors'
import PermissionGroupModel from '#models/permission-group'
import LucidMapping from '#repositories/shared/lucid-mapping'

/** The unique index among the live groups (migration `1700000000180`). */
const SLUG_ALIVE_INDEX = 'permission_groups_slug_alive_key'

/** The key of the advisory lock every permission change takes (`lockForChange`). */
const PERMISSION_CHANGE_LOCK = 'permission-change'

const GrantRows = z.array(z.object({ groupId: z.string(), slug: z.string() }))

/**
 * The permission groups in Postgres. Every query goes through the client of the transaction in
 * progress, and a write that touches two tables (the group and its grants, the memberships of an
 * account) is atomic by itself. The trash filter is always the model's scope
 * (`_standards/backend.md` §4.8), also inside a subquery.
 */
@inject()
export class PermissionGroupLucidRepository extends PermissionGroupRepository {
  constructor(private readonly transaction: TransactionContext) {
    super()
  }

  async paginate(
    criteria: PermissionGroupListCriteria,
  ): Promise<Paginated<PermissionGroup>> {
    const query = PermissionGroupModel.query({
      client: this.transaction.client(),
    }).withScopes((scopes) => scopes.trashed(criteria.trashed))

    // The `OR` goes inside a subquery: chained directly it would escape the trash filter.
    if (criteria.search) {
      const search = LucidMapping.contains(criteria.search)

      query.where((builder) => {
        builder.whereILike('name', search).orWhereILike('slug', search)
      })
    }

    const page = await LucidMapping.page(query, criteria, (row) => row)

    return { meta: page.meta, data: await this.toEntities(page.data) }
  }

  async findById(id: string): Promise<PermissionGroup | null> {
    const row = await PermissionGroupModel.query({
      client: this.transaction.client(),
    })
      .where('id', id)
      .withScopes((scopes) => scopes.trashed())
      .first()

    return this.toEntity(row)
  }

  async findWritable(
    id: string,
    trashed: TrashedMode,
  ): Promise<PermissionGroup | null> {
    const row = await PermissionGroupModel.query({
      client: this.transaction.client(),
    })
      .where('id', id)
      .withScopes((scopes) => scopes.trashed(trashed))
      .first()

    return this.toEntity(row)
  }

  async findManyWritable(
    ids: ReadonlyArray<string>,
  ): Promise<PermissionGroup[]> {
    if (ids.length === 0) return []

    const rows = await PermissionGroupModel.query({
      client: this.transaction.client(),
    })
      .whereIn('id', [...ids])
      .withScopes((scopes) => scopes.trashed())

    return this.toEntities(rows)
  }

  /**
   * A transaction-level advisory lock, one key for every permission change
   * (`pg_advisory_xact_lock`, the lock `Positions.lock` and `LucidMapping.findUnderUniqueLock`
   * use): released by itself when the transaction ends, and taking it again in the same
   * transaction succeeds at once
   * (https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS, "automatically
   * released at the end of the transaction"). An advisory lock and not `forUpdate` on rows
   * (_doc-lib/lucid.md#select-query-builder, https://lucid.adonisjs.com/docs/select-query-builder):
   * the changes that have to wait for each other share no row. A row lock on the account that acts
   * (the first form of this method) let two managers clear each other's group at once, and row
   * locks on the groups, taken in the order of each request, deadlocked two batches. With one key,
   * taken first, there is no order to get wrong. Changes of permission are rare and short, so one
   * queue for all of them costs nothing that shows. By the transaction's own client, as the page
   * asks of a lock; the statement goes through `rawQuery`
   * (_doc-lib/lucid.md#raw-query-builder, https://lucid.adonisjs.com/docs/raw-query-builder).
   */
  async lockForChange(): Promise<void> {
    const trx = this.transaction.open()
    if (!trx) throw new Error('Permission changes require a transaction')

    await trx.rawQuery('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
      PERMISSION_CHANGE_LOCK,
    ])
  }

  async heldBy(userId: string): Promise<PermissionGroup[]> {
    const client = this.transaction.client()
    const rows = await PermissionGroupModel.query({ client })
      .withScopes((scopes) => scopes.trashed())
      .whereIn(
        'id',
        client.from('user_groups').where('user_id', userId).select('group_id'),
      )
      .orderBy('name')
      .orderBy('id')

    return this.toEntities(rows)
  }

  /**
   * Find, then insert or update (`_standards/domain.md` §5.2), and the grants made equal to the
   * permissions, in one transaction. The unique violation of the live slug rolls it back and comes
   * out as the fact: a slug is not personal data, so the index may say it
   * (_doc-lib/postgresql.md#indexes-partial, https://www.postgresql.org/docs/current/indexes-partial.html).
   */
  async save(
    group: PermissionGroup,
  ): Promise<Either<PermissionGroupSlugTaken, void>> {
    const written = await LucidMapping.unlessUnique(
      this.transaction.atomic(() => this.write(group)),
      SLUG_ALIVE_INDEX,
    )
    if (written.isLeft()) return left({ code: 'PERMISSION_GROUP_SLUG_TAKEN' })

    return right(undefined)
  }

  async delete(group: PermissionGroup): Promise<boolean> {
    const deleted: ReadonlyArray<unknown> = await PermissionGroupModel.query({
      client: this.transaction.client(),
    })
      .where('id', group.id)
      .delete()
      .returning('id')

    return deleted.length > 0
  }

  assign(
    userId: string,
    groups: ReadonlyArray<PermissionGroup>,
  ): Promise<void> {
    return this.transaction.atomic(async () => {
      const client = this.transaction.client()
      const kept = [...new Set(groups.map((group) => group.id))]
      const live = PermissionGroupModel.query({ client })
        .withScopes((scopes) => scopes.trashed())
        .select('id')

      await client
        .from('user_groups')
        .where('user_id', userId)
        .whereIn('group_id', live)
        .whereNotIn('group_id', kept)
        .delete()
      if (kept.length === 0) return

      // `on conflict do nothing`: a membership that stays is one row, not an error
      // (https://www.postgresql.org/docs/16/sql-insert.html, "ON CONFLICT Clause").
      await client.rawQuery(
        `insert into user_groups (user_id, group_id)
         values ${kept.map(() => '(?, ?)').join(', ')}
         on conflict do nothing`,
        kept.flatMap((groupId) => [userId, groupId]),
      )
    })
  }

  private async write(group: PermissionGroup): Promise<void> {
    const client = this.transaction.client()
    const props = group.snapshot()
    const existing = await PermissionGroupModel.find(props.id, { client })

    if (existing) {
      await PermissionGroupModel.query({ client })
        .where('id', props.id)
        .update({
          name: props.name,
          description: props.description,
          updatedAt: props.updatedAt,
          deletedAt: props.deletedAt,
        })
    } else {
      await PermissionGroupModel.create(
        {
          id: props.id,
          slug: props.slug,
          name: props.name,
          description: props.description,
          system: props.system,
          createdAt: LucidMapping.dateTime(props.createdAt) ?? undefined,
          updatedAt: LucidMapping.dateTime(props.updatedAt),
          deletedAt: LucidMapping.dateTime(props.deletedAt),
        },
        { client },
      )
    }

    const permissions = [...props.permissions]
    await client
      .from('permission_group_permissions')
      .where('group_id', props.id)
      .whereNotIn('permission_slug', permissions)
      .delete()
    if (permissions.length === 0) return

    await client.rawQuery(
      `insert into permission_group_permissions (group_id, permission_slug)
       values ${permissions.map(() => '(?, ?)').join(', ')}
       on conflict do nothing`,
      permissions.flatMap((permission) => [props.id, permission]),
    )
  }

  private async toEntity(
    row: PermissionGroupModel | null,
  ): Promise<PermissionGroup | null> {
    if (!row) return null
    const [entity] = await this.toEntities([row])

    return entity ?? null
  }

  /** The rows as entities, with the grants of all of them read in one query. */
  private async toEntities(
    rows: ReadonlyArray<PermissionGroupModel>,
  ): Promise<PermissionGroup[]> {
    if (rows.length === 0) return []

    const grants = GrantRows.parse(
      await this.transaction
        .client()
        .from('permission_group_permissions')
        .whereIn(
          'group_id',
          rows.map((row) => row.id),
        )
        .select('group_id as groupId', 'permission_slug as slug'),
    )
    const byGroup = new Map<string, Permission[]>()
    for (const grant of grants) {
      // A stored slug the code dropped grants nothing and is not part of the group.
      if (!PermissionCatalog.isPermission(grant.slug)) continue
      byGroup.set(grant.groupId, [
        ...(byGroup.get(grant.groupId) ?? []),
        grant.slug,
      ])
    }

    return rows.map((row) =>
      PermissionGroup.restore({
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        system: row.system,
        permissions: byGroup.get(row.id) ?? [],
        createdAt: row.createdAt.toJSDate(),
        updatedAt: LucidMapping.date(row.updatedAt),
        deletedAt: LucidMapping.date(row.deletedAt),
      }),
    )
  }
}
