import { BaseSchema } from '@adonisjs/lucid/schema'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'

import { z } from '@maiyu/shared'

import { MigrationFixtures } from '#tests/migration-fixtures'

/**
 * The mold of the spec of a data migration (`_standards/backend.md` §4.13, DECISIONS.md #380,
 * #1117). A migration that reads or writes rows (`this.defer`, `this.db`) has its spec in
 * `tests/migrations/<name without the timestamp>.e2e.spec.ts`, with these four steps: the rows as
 * they were before, `up`, the rows after, and `up` again changing nothing.
 *
 * To write the spec of a real one, copy this file, import the migration in place of `Backfill`
 * (`import Backfill from '#database/migrations/<timestamp>_<name>'`) and write the rows in the
 * tables it touches, through `DatabaseFixtures.reset()` and the factories instead of the scratch
 * table. The kit ships no data migration, so here the four steps run over a table the group
 * creates and drops, which is also the spec of `MigrationFixtures.up`.
 */
const TABLE = 'migration_fixtures_probe'

/** A backfill as the migrations page writes one: the write goes in `this.defer`, and it is idempotent. */
class Backfill extends BaseSchema {
  override up(): Promise<void> {
    this.defer(async (client) => {
      await client
        .from(TABLE)
        .whereNull('read_at')
        .update({ read_at: client.raw('created_at') })
    })

    return Promise.resolve()
  }

  override down(): Promise<void> {
    return Promise.resolve()
  }
}

const Rows = z.array(
  z.object({ label: z.string(), read_at: z.coerce.date().nullable() }),
)

const RECEIVED = new Date('2026-01-10T12:00:00Z')
const OPENED = new Date('2026-01-11T09:30:00Z')

class Probe {
  /** `label -> read_at` (ISO) of every row, in a stable order. */
  static async state(): Promise<Record<string, string | null>> {
    const rows: unknown = await db
      .from(TABLE)
      .select('label', 'read_at')
      .orderBy('label')

    return Object.fromEntries(
      Rows.parse(rows).map((row) => [
        row.label,
        row.read_at?.toISOString() ?? null,
      ]),
    )
  }
}

test.group('migrations > data migration (mold)', (group) => {
  group.each.setup(async () => {
    const { schema } = db.connection()
    await schema.dropTableIfExists(TABLE)
    await schema.createTable(TABLE, (table) => {
      table.string('label', 40).primary()
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('read_at', { useTz: true }).nullable()
    })
    await db.table(TABLE).multiInsert([
      { label: 'old', created_at: RECEIVED, read_at: null },
      { label: 'opened', created_at: RECEIVED, read_at: OPENED },
    ])

    return () => schema.dropTableIfExists(TABLE)
  })

  test('before, up, after: the old row is filled and the one someone opened is left alone', async ({
    assert,
  }) => {
    assert.deepEqual(await Probe.state(), {
      old: null,
      opened: OPENED.toISOString(),
    })

    await MigrationFixtures.up(Backfill)

    assert.deepEqual(await Probe.state(), {
      old: RECEIVED.toISOString(),
      opened: OPENED.toISOString(),
    })
  })

  test('up again changes nothing', async ({ assert }) => {
    await MigrationFixtures.up(Backfill)
    const once = await Probe.state()

    await MigrationFixtures.up(Backfill)

    assert.deepEqual(await Probe.state(), once)
  })
})
