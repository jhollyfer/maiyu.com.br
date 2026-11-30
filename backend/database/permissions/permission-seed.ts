import { inject } from '@adonisjs/core'

import type { Permission } from '@maiyu/shared'

import type { SeedPermissionGroup } from '#database/data/permission-groups'
import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import { PermissionRepository } from '#repositories/permission/permission.repository'

/** What a seed run left alone: a slug of the list held by a live group the seed did not create. */
export type PermissionSeedReport = {
  readonly skipped: ReadonlyArray<string>
}

/**
 * The logic of `permission.seed.ts` (DECISIONS.md #1050), out of `database/seeders/`, where Lucid
 * loads every file as a seeder (DECISIONS.md #380). Idempotent, on every deploy: the catalog table
 * becomes the code's, then each system group is created with its defaults or, when it exists,
 * receives only the defaults it never received (`PermissionGroup.defaultsToGrant`). The name and the
 * grants the administrator changed are never reset. A live group with the slug that the seed did not
 * create is left alone and reported. An archived group does not hold the slug, the seed's or the
 * client's (`permission_groups_slug_alive_key` is unique among the live groups only, DECISIONS.md
 * #1070): the seed creates the live system group and never writes to the archived one. The project's
 * sign-up group is checked before anything is written (`PermissionGroup.signUpSlug`): a deploy with
 * a wrong one stops here. The repository applies the same rule on every sign-up, because the seed
 * runs after the new container is already serving.
 */
@inject()
export class PermissionSeed {
  constructor(private readonly permissions: PermissionRepository) {}

  async run(
    catalog: ReadonlyArray<Permission>,
    groups: ReadonlyArray<SeedPermissionGroup>,
    signUpGroup: string | null,
  ): Promise<PermissionSeedReport> {
    PermissionGroup.signUpSlug(groups, signUpGroup)
    await this.permissions.syncCatalog(catalog)

    const skipped: string[] = []
    for (const group of groups) {
      const defaults = PermissionSeed.defaultsOf(group, catalog)
      const current = await this.permissions.groupBySlug(group.slug)

      if (current === null) {
        await this.permissions.createSystemGroup({
          slug: group.slug,
          name: group.name,
          permissions: defaults,
        })
        continue
      }

      if (!current.system) {
        skipped.push(group.slug)
        continue
      }

      await this.permissions.grantDefaults(
        current.id,
        PermissionGroup.defaultsToGrant(defaults, current.grantedByDefault),
      )
    }

    return { skipped }
  }

  /** The group's default permissions: its list, or the whole catalog for `'all'`. */
  private static defaultsOf(
    group: SeedPermissionGroup,
    catalog: ReadonlyArray<Permission>,
  ): ReadonlyArray<Permission> {
    if (group.permissions === 'all') return catalog

    return group.permissions
  }
}
