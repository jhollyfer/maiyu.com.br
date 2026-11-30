import { inject } from '@adonisjs/core'

import {
  PLATFORM_ROLE,
  PermissionCatalog,
  z,
  type Permission,
} from '@maiyu/shared'

import {
  PermissionRepository,
  type SeededGroupRead,
  type SystemGroupInput,
} from './permission.repository.ts'

import { TransactionContext } from '#core/transaction-context'
import { SignUpGroupConfig } from '#database/data/permission-groups'
import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import PermissionGroupModel from '#models/permission-group'
import UserModel from '#models/user'

const SlugRows = z.array(z.object({ slug: z.string() }))
const IdRow = z.object({ id: z.string() })

/**
 * The permissions and groups in Postgres. Every query goes through the client of the transaction in
 * progress, so the seed's steps and a use case's writes land together with what else it writes. The
 * capability read is one query per request: the grants of the account's live groups. The trash
 * filter is always the model's scope (`_standards/backend.md` §4.8), also inside a subquery.
 */
@inject()
export class PermissionLucidRepository extends PermissionRepository {
  constructor(
    private readonly transaction: TransactionContext,
    private readonly signUp: SignUpGroupConfig,
  ) {
    super()
  }

  async slugsOf(userId: string): Promise<Permission[]> {
    const client = this.transaction.client()
    const liveGroups = PermissionGroupModel.query({ client })
      .withScopes((scopes) => scopes.trashed())
      .whereIn(
        'id',
        client.from('user_groups').where('user_id', userId).select('group_id'),
      )
      .select('id')
    const rows = SlugRows.parse(
      await client
        .from('permission_group_permissions')
        .whereIn('group_id', liveGroups)
        .distinct('permission_slug as slug')
        .orderBy('slug'),
    )

    return PermissionLucidRepository.known(rows.map((row) => row.slug))
  }

  syncCatalog(slugs: ReadonlyArray<Permission>): Promise<void> {
    return this.transaction.atomic(async () => {
      const client = this.transaction.client()
      const kept = [...slugs]
      const inUse = SlugRows.parse(
        await client
          .from('permission_group_permissions')
          .whereNotIn('permission_slug', kept)
          .distinct('permission_slug as slug')
          .orderBy('slug'),
      )
      if (inUse.length > 0) {
        throw new Error(
          `permissions dropped from the code are still granted by a group: ${inUse.map((row) => row.slug).join(', ')}; write a migration that moves or removes the grants first`,
        )
      }

      await client.from('permissions').whereNotIn('slug', kept).delete()
      if (kept.length === 0) return

      // `on conflict do nothing`: the catalog only grows here, and two seeds at once both succeed
      // (https://www.postgresql.org/docs/16/sql-insert.html, "ON CONFLICT Clause").
      await client.rawQuery(
        `insert into permissions (slug) values ${kept.map(() => '(?)').join(', ')} on conflict (slug) do nothing`,
        kept,
      )
    })
  }

  async groupBySlug(slug: string): Promise<SeededGroupRead | null> {
    const group = await PermissionGroupModel.query({
      client: this.transaction.client(),
    })
      .where('slug', slug)
      .withScopes((scopes) => scopes.trashed())
      .first()
    if (!group) return null

    return {
      id: group.id,
      system: group.system,
      grantedByDefault: PermissionLucidRepository.known(group.grantedByDefault),
    }
  }

  createSystemGroup(input: SystemGroupInput): Promise<void> {
    return this.transaction.atomic(async () => {
      const client = this.transaction.client()
      const created: ReadonlyArray<unknown> = await client
        .table('permission_groups')
        .insert({
          slug: input.slug,
          name: input.name,
          system: true,
          granted_by_default: [...input.permissions],
        })
        .returning('id')
      const { id } = IdRow.parse(created[0])

      await this.insertGrants(id, input.permissions)
    })
  }

  grantDefaults(
    groupId: string,
    permissions: ReadonlyArray<Permission>,
  ): Promise<void> {
    if (permissions.length === 0) return Promise.resolve()

    return this.transaction.atomic(async () => {
      await this.insertGrants(groupId, permissions)
      // `array(select distinct unnest(...))`: the mark keeps each slug once, whatever was there.
      await this.transaction.client().rawQuery(
        `update permission_groups
           set granted_by_default = array(
             select distinct slug from unnest(granted_by_default || ?::text[]) as slug order by slug
           ),
           updated_at = now()
         where id = ?`,
        [`{${permissions.join(',')}}`, groupId],
      )
    })
  }

  async joinSignUpGroup(userId: string): Promise<void> {
    const slug = PermissionGroup.signUpSlug(
      this.signUp.groups,
      this.signUp.slug,
    )
    if (slug === null) return

    await this.transaction.atomic(async () => {
      const group = await this.groupBySlug(slug)
      if (group === null || !group.system)
        throw new Error(PermissionRepository.signUpGroupMissing(slug))

      // `on conflict do nothing`: joining twice is one row, not an error
      // (https://www.postgresql.org/docs/16/sql-insert.html, "ON CONFLICT Clause").
      await this.transaction
        .client()
        .rawQuery(
          'insert into user_groups (user_id, group_id) values (?, ?) on conflict do nothing',
          [userId, group.id],
        )
    })
  }

  async grantOwner(email: string): Promise<boolean> {
    const client = this.transaction.client()
    const liveAccount = UserModel.query({ client })
      .whereRaw('lower(email) = lower(?)', [email])
      .withScopes((scopes) => scopes.notDeleted())
      .select('id')
    const updated: ReadonlyArray<unknown> = await client
      .from('users')
      .whereIn('id', liveAccount)
      .update({ platform_role: PLATFORM_ROLE.OWNER, updated_at: new Date() })
      .returning('id')

    return updated.length > 0
  }

  private async insertGrants(
    groupId: string,
    permissions: ReadonlyArray<Permission>,
  ): Promise<void> {
    if (permissions.length === 0) return

    await this.transaction.client().rawQuery(
      `insert into permission_group_permissions (group_id, permission_slug)
       values ${permissions.map(() => '(?, ?)').join(', ')}
       on conflict do nothing`,
      permissions.flatMap((permission) => [groupId, permission]),
    )
  }

  /** The slugs of the catalog among `values`: a stored slug the code dropped grants nothing. */
  private static known(values: ReadonlyArray<string>): Permission[] {
    return values.filter((value) => PermissionCatalog.isPermission(value))
  }
}
