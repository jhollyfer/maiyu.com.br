import type { BaseSchema } from '@adonisjs/lucid/schema'
import db from '@adonisjs/lucid/services/db'

/**
 * What the spec of a data migration needs (`_standards/backend.md` §4.13, DECISIONS.md #1117): a
 * migration that reads or writes rows runs once in production with no second chance, so its spec
 * runs it against the test database. A class with statics: a kit fixture has a home like any
 * other function (`_standards/typescript.md` §6).
 */
export class MigrationFixtures {
  /**
   * Runs `up` of one migration on the test connection, the way the migrator runs each file:
   * `execUp` calls `up()`, executes the schema statements it tracked and then the `this.defer`
   * callbacks. `execUp` is not on the migrations page (https://lucid.adonisjs.com/docs/migrations,
   * "Data migrations" and "Running migrations programmatically" show `this.defer` and the runner);
   * it is read in the installed type (`@adonisjs/lucid` `build/src/schema/main.d.ts`,
   * `execUp(): Promise<true | string[]>`).
   *
   * The suite already migrated the whole schema (`tests/bootstrap.ts`), so the migration under
   * test is one that only moves data, in its own file (_doc-lib/lucid.md#migrations): the spec
   * writes the rows as they were before it, calls this, reads them, and calls it again to see that
   * a second run changes nothing.
   */
  static async up(Migration: typeof BaseSchema): Promise<void> {
    const migration = new Migration(db.connection(), Migration.name, false)

    await migration.execUp()
  }
}
