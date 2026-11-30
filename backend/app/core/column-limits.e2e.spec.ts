import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'

import { z } from '@maiyu/shared'

import { COLUMN_LIMITS } from '#core/column-limits'

/**
 * `COLUMN_LIMITS` against the columns the migrations created (`_standards/backend.md` §4.7,
 * "Modelagem do Postgres"; DECISIONS.md #1111). The key names the column (`SLUG` is every column
 * called `slug`, `POSTAL_CODE` every `postal_code`) and the value is the `varchar(N)` of the
 * longest one. Shorter than the column, a value the write accepted is refused as a route
 * parameter (adacaibs: `SLUG = 255` over a `varchar(512)`, so a 300-character slug saved and its
 * public page answered 422). Longer than every column, the door lets through a value no row can
 * hold.
 *
 * The generated `database/schema.ts` carries the type of a column and not its length, so the
 * length is read where it lives, in the catalog of the migrated database: `character_maximum_length`
 * of `information_schema.columns` (https://www.postgresql.org/docs/16/infoschema-columns.html;
 * `_doc-lib/postgresql.md` has no entry for the information schema). The functional suite migrates
 * before its first spec (`tests/bootstrap.ts`), so no test here writes a row.
 */
const Lengths = z.array(
  z.object({
    table_name: z.string(),
    // `null` for `text` and for a `varchar` with no length.
    character_maximum_length: z.number().int().nullable(),
  }),
)

type ColumnLength = {
  readonly table: string
  readonly length: number | null
}

class ColumnCatalog {
  /** `SLUG` → `slug`, `POSTAL_CODE` → `postal_code`: the column a limit key names. */
  static columnOf(key: string): string {
    return key.toLowerCase()
  }

  /** Every column called `column` in the tables of the connection's schema. */
  static async lengthsOf(column: string): Promise<ReadonlyArray<ColumnLength>> {
    const rows: unknown = await db
      .from('information_schema.columns')
      .whereRaw('table_schema = current_schema()')
      .where('column_name', column)
      .select('table_name', 'character_maximum_length')
      .orderBy('table_name')

    return Lengths.parse(rows).map((row) => ({
      table: row.table_name,
      length: row.character_maximum_length,
    }))
  }

  /**
   * What is wrong between a limit and its columns, one line each: a column with no length, or a
   * limit that is not the longest column.
   */
  static mismatches(
    key: string,
    limit: number,
    columns: ReadonlyArray<ColumnLength>,
  ): ReadonlyArray<string> {
    const column = ColumnCatalog.columnOf(key)
    const unbounded = columns
      .filter(({ length }) => length === null)
      .map(({ table }) => `${table}.${column} has no length`)
    const longest = Math.max(...columns.map(({ length }) => length ?? 0))
    if (unbounded.length > 0 || longest === limit) return unbounded

    return [
      `COLUMN_LIMITS.${key} is ${limit} and the longest ${column} column is varchar(${longest})`,
    ]
  }
}

test.group('core > column limits (e2e)', () => {
  for (const [key, limit] of Object.entries(COLUMN_LIMITS)) {
    test(`COLUMN_LIMITS.${key} is the length of the longest ${ColumnCatalog.columnOf(key)} column`, async ({
      assert,
    }) => {
      const columns = await ColumnCatalog.lengthsOf(ColumnCatalog.columnOf(key))

      assert.isAbove(
        columns.length,
        0,
        `no table has a ${ColumnCatalog.columnOf(key)} column: the limit guards nothing`,
      )
      assert.deepEqual(ColumnCatalog.mismatches(key, limit, columns), [])
    })
  }

  test('a limit shorter or longer than the column, and a column with no length, are named', ({
    assert,
  }) => {
    const columns = [
      { table: 'cities', length: 80 },
      { table: 'notices', length: 512 },
    ]

    assert.deepEqual(ColumnCatalog.mismatches('SLUG', 512, columns), [])
    assert.deepEqual(ColumnCatalog.mismatches('SLUG', 255, columns), [
      'COLUMN_LIMITS.SLUG is 255 and the longest slug column is varchar(512)',
    ])
    assert.deepEqual(ColumnCatalog.mismatches('SLUG', 600, columns), [
      'COLUMN_LIMITS.SLUG is 600 and the longest slug column is varchar(512)',
    ])
    assert.deepEqual(
      ColumnCatalog.mismatches('SLUG', 80, [{ table: 'pages', length: null }]),
      ['pages.slug has no length'],
    )
  })
})
