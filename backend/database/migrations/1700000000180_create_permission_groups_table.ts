import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The permission groups (`_standards/backend.md` §4.14, DECISIONS.md #1050): the client's data, an
 * account holds the union of its groups' permissions. `system` marks the groups the seed creates
 * (`database/data/permission-groups.project.ts`): their slug is fixed. `granted_by_default` is what
 * the seed already granted once to the group, so a default permission that is new reaches the group
 * once and one the administrator revoked is not granted again on the next deploy (from lowcodejs
 * `grantedByDefault`). The slug is unique among the live groups only (BE-75): an archived group
 * frees it.
 */
export default class extends BaseSchema {
  protected tableName = 'permission_groups'

  override up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table
        .uuid('id')
        .primary()
        .defaultTo(this.db.knexRawQuery('gen_random_uuid()'))
      table.string('slug', 64).notNullable()
      table.string('name', 120).notNullable()
      table.string('description', 255).nullable()
      table.boolean('system').notNullable().defaultTo(false)
      table
        .specificType('granted_by_default', 'text[]')
        .notNullable()
        .defaultTo(this.db.knexRawQuery("'{}'::text[]"))
      table
        .timestamp('created_at')
        .notNullable()
        .defaultTo(this.db.knexRawQuery('now()'))
      table.timestamp('updated_at').nullable()
      table.timestamp('deleted_at').nullable()
    })
    this.schema.raw(
      'create unique index permission_groups_slug_alive_key on permission_groups (slug) where deleted_at is null',
    )

    return Promise.resolve()
  }

  override down(): Promise<void> {
    this.schema.dropTable(this.tableName)

    return Promise.resolve()
  }
}
