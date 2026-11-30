import { BaseCommand, args } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

import { PermissionRepository } from '#repositories/permission/permission.repository'

/**
 * Makes an existing account the platform owner (`_standards/backend.md` §4.14, DECISIONS.md #1050):
 * `node ace owner:grant <email>`. The owner holds the whole catalog and is the only bypass, so it
 * comes from here or from the seed, never from a screen or an endpoint. The account must exist and
 * be live; an unknown e-mail changes nothing and exits 1. Raising access revokes no session: the
 * next request reads the new role.
 * _doc-lib/adonisjs.md#guides/ace/arguments, https://docs.adonisjs.com/guides/ace/arguments
 */
export default class OwnerGrant extends BaseCommand {
  static override commandName = 'owner:grant'
  static override description =
    'Makes the account with this e-mail the platform owner'

  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'E-mail of the existing account' })
  declare email: string

  override async run() {
    const permissions = await this.app.container.make(PermissionRepository)

    if (!(await permissions.grantOwner(this.email))) {
      this.logger.error(
        `owner:grant: no live account has the e-mail ${this.email}. Nothing was changed.`,
      )
      this.exitCode = 1
      return
    }

    this.logger.success(`owner:grant: ${this.email} is now the platform owner`)
  }
}
