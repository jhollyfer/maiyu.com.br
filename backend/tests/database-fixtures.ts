import testUtils from '@adonisjs/core/services/test_utils'

/**
 * The state of the database between two tests of the functional suite. A class with statics: a
 * kit fixture has a home like any other function (`_standards/typescript.md` §6, DECISIONS.md
 * #1116). From adacaibs `tests/database-fixtures.ts`, where it was the loose `resetDatabase`.
 */
export class DatabaseFixtures {
  /**
   * Empties the database and runs the seeders again; returns the teardown Japa registers
   * (`group.each.setup(() => DatabaseFixtures.reset())`). The project's `resetDatabase`
   * (`tests/http-skeleton-fixtures.ts`) wraps it with what the project arranges around the run.
   *
   * `truncate()` does NOT truncate: it runs the migrations and **returns** the function that
   * truncates, which Japa registers as the test teardown. Discarding that return means the
   * database is never cleaned, and a test sees the previous one's data
   * (_doc-lib/adonisjs.md#guides/testing/resetting-state-between-tests,
   * https://docs.adonisjs.com/guides/testing/resetting-state-between-tests: "the `truncate()` hook
   * runs pending migrations before the test and returns a cleanup function").
   */
  static async reset(): Promise<() => Promise<void>> {
    const teardown = await testUtils.db().truncate()

    await testUtils.db().seed()

    return teardown
  }
}
