import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'

import { KIT_PERMISSION, PERMISSIONS, z } from '@maiyu/shared'

import { PermissionSeed } from '#database/permissions/permission-seed'
import { resetDatabase } from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'

const { AUDIT_LOGS_READ, STORAGES_MANAGE } = KIT_PERMISSION

const GroupRows = z.array(
  z.object({
    id: z.string(),
    system: z.boolean(),
    deletedAt: z.date().nullable(),
  }),
)
const GrantRows = z.array(z.object({ slug: z.string() }))

/** What the seed left in Postgres for a slug: the spec's own groups, never the project's list. */
class SeededGroups {
  /** An archived group holding the slug, the seed's (`system`) or the client's, with one grant. */
  static async archived(slug: string, system: boolean): Promise<string> {
    const id = await PermissionFixtures.group([AUDIT_LOGS_READ], slug)
    await db.from('permission_groups').where('id', id).update({ system })
    await PermissionFixtures.archive(id)

    return id
  }

  /** The live groups with the slug: whether each is the seed's. */
  static async live(slug: string) {
    const rows = GroupRows.parse(
      await db
        .from('permission_groups')
        .where('slug', slug)
        .select('id', 'system', 'deleted_at as deletedAt'),
    )

    return rows.filter((row) => row.deletedAt === null)
  }

  static async grantsOf(groupId: string): Promise<string[]> {
    const rows = GrantRows.parse(
      await db
        .from('permission_group_permissions')
        .where('group_id', groupId)
        .select('permission_slug as slug')
        .orderBy('permission_slug'),
    )

    return rows.map((row) => row.slug)
  }
}

/**
 * The seed over Postgres, where the slug is unique among the live groups only
 * (`permission_groups_slug_alive_key`): an archived group does not hold the slug, so the seed
 * creates the live system group and never writes to the archived one (DECISIONS.md #1070).
 */
test.group('seeders > permission (e2e)', (group) => {
  group.each.setup(() => resetDatabase())

  test(
    'an archived {owner} group with the slug is left alone and the live system group is created',
  )
    .with([
      { owner: 'system', system: true },
      { owner: 'client', system: false },
    ])
    .run(async ({ assert }, { system }) => {
      const seed = await app.container.make(PermissionSeed)
      // No group at the start, the project's included: no slug of its list can hold the spec's.
      await PermissionFixtures.clear()
      const archived = await SeededGroups.archived('spec-editor', system)
      const groups = [
        {
          slug: 'spec-editor',
          name: 'Spec editor',
          permissions: [STORAGES_MANAGE],
        },
      ]

      const report = await seed.run(PERMISSIONS, groups, null)
      await seed.run(PERMISSIONS, groups, null)

      assert.deepEqual(report.skipped, [])
      const live = await SeededGroups.live('spec-editor')
      assert.lengthOf(live, 1)
      assert.isTrue(live[0]?.system ?? false)
      assert.deepEqual(await SeededGroups.grantsOf(live[0]?.id ?? ''), [
        STORAGES_MANAGE,
      ])
      assert.deepEqual(await SeededGroups.grantsOf(archived), [AUDIT_LOGS_READ])
    })
})
