import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The groups each account belongs to (`_standards/backend.md` §4.14, DECISIONS.md #1050): a set,
 * with no main group, and the account holds the union of their permissions. `auth()` reads it on
 * every request, so a change of groups holds on the next request without revoking the session.
 * Both sides go with their row (`cascade`).
 */
export default class extends BaseSchema {
  protected tableName = 'user_groups'

  override up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table
        .uuid('user_id')
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
        .withKeyName('user_groups_user_id_foreign')
      table
        .uuid('group_id')
        .notNullable()
        .references('id')
        .inTable('permission_groups')
        .onDelete('CASCADE')
        .withKeyName('user_groups_group_id_foreign')
      table
        .timestamp('created_at')
        .notNullable()
        .defaultTo(this.db.knexRawQuery('now()'))
      table.primary(['user_id', 'group_id'], {
        constraintName: 'user_groups_pkey',
      })
      // Who is in a group (the groups screen, the self-lock check): the primary key starts with the user.
      table.index(['group_id'], 'user_groups_group_id_index')
    })

    return Promise.resolve()
  }

  override down(): Promise<void> {
    this.schema.dropTable(this.tableName)

    return Promise.resolve()
  }
}
