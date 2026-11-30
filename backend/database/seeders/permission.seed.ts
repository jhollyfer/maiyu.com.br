import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { BaseSeeder } from '@adonisjs/lucid/seeders'

import { PERMISSIONS } from '@maiyu/shared'

import {
  SEED_PERMISSION_GROUPS,
  SignUpGroupConfig,
} from '#database/data/permission-groups'
import { PermissionSeed } from '#database/permissions/permission-seed'

/**
 * The permission catalog and the system groups (`_standards/backend.md` §4.14, DECISIONS.md #1050),
 * in every environment and on every deploy: the catalog table follows the code and a default
 * permission that is new reaches the existing groups once. One seeder for both, because `db:seed`
 * runs the files in the order the filesystem returns, and the groups need the catalog first. The
 * logic is in `database/permissions/` (DECISIONS.md #380).
 * _doc-lib/lucid.md#seeders, https://lucid.adonisjs.com/docs/seeders
 */
export default class extends BaseSeeder {
  override async run() {
    const seed = await app.container.make(PermissionSeed)
    const signUp = await app.container.make(SignUpGroupConfig)
    const { skipped } = await seed.run(
      PERMISSIONS,
      SEED_PERMISSION_GROUPS,
      signUp.slug,
    )

    for (const slug of skipped)
      logger.warn(
        `permission group ${slug} exists and is not a system group: its default permissions were left alone`,
      )
  }
}
