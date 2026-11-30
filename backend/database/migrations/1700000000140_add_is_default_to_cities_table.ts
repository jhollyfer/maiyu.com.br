import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The city a visitor lands on when the site needs one and the visitor has not chosen (bloco `city`,
 * DECISIONS.md #845): at most one row is the default, so the entry rule (`CityEntry` of the
 * frontend) has a single answer. Additive: `false` keeps every existing city as it was. The partial
 * unique index is the second lock behind the use-cases that clear the old default before they set
 * the new one: two defaults cannot exist even for a path that skipped them.
 */
export default class extends BaseSchema {
  protected tableName = 'cities'

  override up(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('is_default').notNullable().defaultTo(false)
    })
    this.schema.raw(
      'create unique index cities_single_default_key on cities (is_default) where is_default',
    )

    return Promise.resolve()
  }

  override down(): Promise<void> {
    this.schema.raw('drop index if exists cities_single_default_key')
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('is_default')
    })

    return Promise.resolve()
  }
}
