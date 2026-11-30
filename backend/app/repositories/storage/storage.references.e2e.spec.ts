import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'

import { STORAGE_REFERENCES } from './storage.references.ts'

type Column = { readonly table: string; readonly column: string }

/** `<table>.<column>`, the key both sides of the comparison speak. */
function columnKey(column: Column): string {
  return `${column.table}.${column.column}`
}

/**
 * The columns of the current schema whose foreign key points to `storages`, read from the catalog
 * (`pg_constraint`, https://www.postgresql.org/docs/current/catalog-pg-constraint.html): `conrelid`
 * is the table that holds the key, `conkey` its columns, `confrelid` the table it points to.
 */
async function foreignKeysToStorages(): Promise<string[]> {
  const { rows } = await db.rawQuery<{ rows: Column[] }>(
    `select cls.relname as "table", att.attname as "column"
       from pg_constraint con
       join pg_class cls on cls.oid = con.conrelid
       join pg_namespace nsp on nsp.oid = cls.relnamespace
       join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any (con.conkey)
      where con.contype = 'f'
        and con.confrelid = 'storages'::regclass
        and nsp.nspname = current_schema()
      order by 1, 2`,
  )

  return rows.map(columnKey)
}

/** The columns that exist in the current schema, to catch a typo in the list. */
async function existingColumns(): Promise<Set<string>> {
  const { rows } = await db.rawQuery<{ rows: Column[] }>(
    `select table_name as "table", column_name as "column"
       from information_schema.columns
      where table_schema = current_schema()`,
  )

  return new Set(rows.map(columnKey))
}

/**
 * `STORAGE_REFERENCES` is what `usedBy` and `storages:prune` read (`_standards/backend.md` §5.4):
 * the `NOT IN` of the prune only looks at the columns in the list, so a column the project forgot is
 * a file in use that the prune deletes after 24 h. The database knows every foreign key, and this
 * spec compares the two: it runs after the migrations, so a project's new pivot or cover column
 * fails here before it reaches production.
 */
test.group('repositories > storage references (e2e)', () => {
  test('every foreign key to storages is listed in STORAGE_REFERENCES', async ({
    assert,
  }) => {
    const listed = new Set(STORAGE_REFERENCES.map(columnKey))

    const missing = (await foreignKeysToStorages()).filter(
      (key) => !listed.has(key),
    )

    assert.deepEqual(
      missing,
      [],
      `columns that point to storages and are missing from storage.references.ts: ${missing.join(', ')}`,
    )
  })

  test('every entry of STORAGE_REFERENCES is a column of the schema', async ({
    assert,
  }) => {
    const columns = await existingColumns()

    const unknown = STORAGE_REFERENCES.map(columnKey).filter(
      (key) => !columns.has(key),
    )

    assert.deepEqual(unknown, [])
  })
})
