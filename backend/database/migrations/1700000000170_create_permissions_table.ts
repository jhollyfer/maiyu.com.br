import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The permission catalog (`_standards/backend.md` §4.14, DECISIONS.md #1050): one row per slug of
 * `PERMISSIONS` in the shared, kept equal to the code by `permission.seed.ts`. The slug is the key:
 * the code names permissions by slug, and the group's grants point at it with `restrict`, so a slug
 * the code dropped while a group still grants it stops the seed instead of vanishing. The label and
 * the description are i18n, never a column.
 */
export default class extends BaseSchema {
  protected tableName = 'permissions'

  override up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.string('slug', 64).primary()
      table
        .timestamp('created_at')
        .notNullable()
        .defaultTo(this.db.knexRawQuery('now()'))
    })

    return Promise.resolve()
  }

  override down(): Promise<void> {
    this.schema.dropTable(this.tableName)

    return Promise.resolve()
  }
}
