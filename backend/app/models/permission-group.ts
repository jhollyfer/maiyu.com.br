import { column, scope } from '@adonisjs/lucid/orm'

import { TRASHED_MODE, type TrashedMode } from '@maiyu/shared'

import { PermissionGroupSchema } from '#database/schema'

/**
 * A permission group (`_standards/backend.md` §4.14, DECISIONS.md #1050): the client's data, with a
 * trash. Only its two repositories read it: `PermissionLucidRepository` (the capability and the seed)
 * and `PermissionGroupLucidRepository` (the groups screen).
 */
export default class PermissionGroup extends PermissionGroupSchema {
  /**
   * The trash cut, the one soft-delete filter of the table (`_standards/backend.md` §4.8): written
   * by hand in each query it depends on someone remembering, and `pattern:check` refuses it outside
   * here. With no mode, the live groups, which are the only ones that grant anything and hold a slug
   * (_doc-lib/lucid.md#model-query-scopes, https://lucid.adonisjs.com/docs/model-query-scopes).
   */
  static trashed = scope((query, mode?: TrashedMode) => {
    if (mode === TRASHED_MODE.WITH) return

    if (mode === TRASHED_MODE.ONLY) {
      query.whereNotNull('deletedAt')
      return
    }

    query.whereNull('deletedAt')
  })

  /**
   * Redeclared only to narrow the type: `database/schema.ts` is generated from the columns and
   * delivers the `text[]` as `any`. The slugs are checked against the catalog by whoever reads them.
   */
  @column()
  declare grantedByDefault: string[]
}
