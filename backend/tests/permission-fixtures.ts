import db from '@adonisjs/lucid/services/db'
import type { ApiClient } from '@japa/api-client'

import { z, type Permission } from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import { authenticate, type Session } from '#tests/http-core-fixtures'
import { loginOf } from '#tests/users-fixtures'

const IdRow = z.object({ id: z.string() })
const GroupRow = z.object({
  slug: z.string(),
  system: z.boolean(),
  deleted_at: z.date().nullable(),
})
const SlugRows = z.array(z.object({ slug: z.string() }))
const GroupIdRows = z.array(z.object({ groupId: z.string() }))

/** An account signed in whose capability comes from one group of its own. */
export type SignedManager = {
  readonly userId: string
  readonly groupId: string
  readonly session: Session
}

/**
 * The groups of the kit's specs (DECISIONS.md #1050), written straight to the tables the seed fills:
 * a group that is not the seed's, its grants, and who is in it. The specs build their own groups and
 * never read the project's list (`database/data/permission-groups.project.ts`), so a project that
 * changes its groups does not break them. The catalog itself comes from the seed that
 * `resetDatabase()` runs.
 */
export class PermissionFixtures {
  private static sequence = 0

  /** A live group, not the seed's, that grants `permissions`. Returns its id. */
  static group(
    permissions: ReadonlyArray<Permission>,
    slug?: string,
  ): Promise<string> {
    return PermissionFixtures.insert(permissions, slug, false)
  }

  /** A live group of the seed (`system`), as `permission.seed.ts` leaves one. Returns its id. */
  static system(
    permissions: ReadonlyArray<Permission>,
    slug?: string,
  ): Promise<string> {
    return PermissionFixtures.insert(permissions, slug, true)
  }

  /**
   * An account in a group of its own that grants `permissions`, signed in: who the specs of the
   * permission routes act as. Never the platform owner, so the grant ceiling and the self-lock
   * apply to it.
   */
  static async manager(
    client: ApiClient,
    permissions: ReadonlyArray<Permission>,
  ): Promise<SignedManager> {
    const user = await UserFactory.create()
    const groupId = await PermissionFixtures.group(permissions)
    await PermissionFixtures.join(user.id, groupId)
    const session = await authenticate(client, loginOf(user), FACTORY_PASSWORD)

    return { userId: user.id, groupId, session }
  }

  /** How many times a concurrency spec repeats its pair: a race that loses once in six still shows. */
  static readonly RACE_ROUNDS = 6

  /**
   * Leaves the account in two new groups only, each giving it `permissions`: either may go, never
   * both. What each round of a concurrency spec of the self-lock starts from (DECISIONS.md #1169);
   * the account signs in once, so the rounds do not spend the sign-in limit.
   */
  static async twoGroupsOf(
    userId: string,
    permissions: ReadonlyArray<Permission>,
  ): Promise<readonly [string, string]> {
    await db.from('user_groups').where('user_id', userId).delete()
    const first = await PermissionFixtures.group(permissions)
    const second = await PermissionFixtures.group(permissions)
    await PermissionFixtures.join(userId, first)
    await PermissionFixtures.join(userId, second)

    return [first, second]
  }

  /** Makes the grants of the group exactly `permissions`: how a round of a spec starts over. */
  static async regrant(
    groupId: string,
    permissions: ReadonlyArray<Permission>,
  ): Promise<void> {
    await db
      .from('permission_group_permissions')
      .where('group_id', groupId)
      .delete()
    if (permissions.length === 0) return

    await db.table('permission_group_permissions').multiInsert(
      permissions.map((permission) => ({
        group_id: groupId,
        permission_slug: permission,
      })),
    )
  }

  /** The slugs the account holds now through its live groups, sorted: what `auth()` would read. */
  static async capabilityOf(userId: string): Promise<string[]> {
    const slugs = new Set<string>()
    for (const groupId of await PermissionFixtures.membershipsOf(userId)) {
      const group = await PermissionFixtures.read(groupId)
      if (!group || group.archived) continue
      for (const slug of await PermissionFixtures.grantsOf(groupId))
        slugs.add(slug)
    }

    return [...slugs].toSorted()
  }

  /** What the group grants, sorted, straight from the table. */
  static async grantsOf(groupId: string): Promise<string[]> {
    const rows = SlugRows.parse(
      await db
        .from('permission_group_permissions')
        .where('group_id', groupId)
        .select('permission_slug as slug')
        .orderBy('slug'),
    )

    return rows.map((row) => row.slug)
  }

  /** The row of the group, or `null` when it is gone. */
  static async read(
    groupId: string,
  ): Promise<{ slug: string; system: boolean; archived: boolean } | null> {
    const row: unknown = await db
      .from('permission_groups')
      .where('id', groupId)
      .select('slug', 'system', 'deleted_at')
      .first()
    if (row === null || row === undefined) return null
    const group = GroupRow.parse(row)

    return {
      slug: group.slug,
      system: group.system,
      archived: group.deleted_at !== null,
    }
  }

  /** The ids of every group the account is in, archived ones included. */
  static async membershipsOf(userId: string): Promise<string[]> {
    const rows = GroupIdRows.parse(
      await db
        .from('user_groups')
        .where('user_id', userId)
        .select('group_id as groupId'),
    )

    return rows.map((row) => row.groupId)
  }

  private static async insert(
    permissions: ReadonlyArray<Permission>,
    slug: string | undefined,
    system: boolean,
  ): Promise<string> {
    PermissionFixtures.sequence += 1
    const created: ReadonlyArray<unknown> = await db
      .table('permission_groups')
      .insert({
        slug: slug ?? `spec-group-${PermissionFixtures.sequence}`,
        name: `Spec group ${PermissionFixtures.sequence}`,
        system,
      })
      .returning('id')
    const { id } = IdRow.parse(created[0])

    if (permissions.length > 0)
      await db.table('permission_group_permissions').multiInsert(
        permissions.map((permission) => ({
          group_id: id,
          permission_slug: permission,
        })),
      )

    return id
  }

  /** Removes every group, the seed's included: a spec of the catalog starts from no grant. */
  static async clear(): Promise<void> {
    await db.from('permission_groups').delete()
  }

  /** Puts the account in the group. */
  static async join(userId: string, groupId: string): Promise<void> {
    await db.table('user_groups').insert({ user_id: userId, group_id: groupId })
  }

  /** Takes the account out of the group. */
  static async leave(userId: string, groupId: string): Promise<void> {
    await db
      .from('user_groups')
      .where({ user_id: userId, group_id: groupId })
      .delete()
  }

  /** Archives the group: its grants stop counting on the next request. */
  static async archive(groupId: string): Promise<void> {
    await db
      .from('permission_groups')
      .where('id', groupId)
      .update({ deleted_at: new Date() })
  }
}
