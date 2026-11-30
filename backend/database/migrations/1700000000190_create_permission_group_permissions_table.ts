import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * What each group grants (`_standards/backend.md` §4.14, DECISIONS.md #1050). The group goes with
 * its grants (`cascade`); the permission does not (`restrict`): a slug still granted cannot leave the
 * catalog, and renaming one is a migration that moves the grants first.
 */
export default class extends BaseSchema {
  protected tableName = 'permission_group_permissions'

  override up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table
        .uuid('group_id')
        .notNullable()
        .references('id')
        .inTable('permission_groups')
        .onDelete('CASCADE')
        .withKeyName('permission_group_permissions_group_id_foreign')
      table
        .string('permission_slug', 64)
        .notNullable()
        .references('slug')
        .inTable('permissions')
        .onDelete('RESTRICT')
        .withKeyName('permission_group_permissions_permission_slug_foreign')
      table.primary(['group_id', 'permission_slug'], {
        constraintName: 'permission_group_permissions_pkey',
      })
      // The catalog sync asks whether a slug is still granted: the primary key starts with the group.
      table.index(
        ['permission_slug'],
        'permission_group_permissions_slug_index',
      )
    })

    return Promise.resolve()
  }

  override down(): Promise<void> {
    this.schema.dropTable(this.tableName)

    return Promise.resolve()
  }
}
