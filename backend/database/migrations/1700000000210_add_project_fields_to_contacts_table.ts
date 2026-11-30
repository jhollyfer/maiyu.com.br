import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The storefront form asks more (DECISIONS.md, the #17 revised by the owner): the phone, optional
 * and from any country, and what the visitor wants built, where it stands and the investment
 * range. The three are required by the validator, but the columns are nullable: a row born before
 * this migration has none of them, and it must not be erased or invented.
 *
 * Literal values (DECISIONS.md #354): they match `CONTACT_PROJECT_TYPES`, `CONTACT_STAGES` and
 * `CONTACT_BUDGETS` in the shared. The phone is personal data under the same 12 months sweep as the
 * name and the e-mail. `down` drops the four columns and Postgres drops the check of each enum with
 * them (_doc-lib/lucid.md#migrations, https://lucid.adonisjs.com/docs/migrations).
 */
export default class extends BaseSchema {
  protected tableName = 'contacts'

  override up(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      // The validator's ceiling: a longer value is a 422, never a database error.
      table.string('phone', 30).nullable()
      table
        .enum('project_type', [
          'custom_system',
          'mvp',
          'app',
          'integration',
          'hosting',
          'ai',
          'unsure',
        ])
        .nullable()
      table
        .enum('stage', ['idea', 'for_organization', 'existing_system'])
        .nullable()
      table
        .enum('budget', [
          'up_to_15k',
          'from_15k_to_40k',
          'from_40k_to_100k',
          'over_100k',
          'unsure',
        ])
        .nullable()
    })

    return Promise.resolve()
  }

  override down(): Promise<void> {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('budget')
      table.dropColumn('stage')
      table.dropColumn('project_type')
      table.dropColumn('phone')
    })

    return Promise.resolve()
  }
}
