import db from '@adonisjs/lucid/services/db'

import { z } from '@maiyu/shared'

import { DemoProject } from '#database/demo/demo.project'

const TableNames = z.array(z.object({ table_name: z.string() }))
const Counts = z.array(z.object({ count: z.coerce.number() }))

/** How many rows each table of the schema holds, by table name. */
export type RowCounts = Readonly<Record<string, number>>

/**
 * What the specs of the demonstration arrange and measure (`database/demo/`, DECISIONS.md #802,
 * #1115). A class with statics: a kit fixture has a home like any other function
 * (`_standards/typescript.md` §6).
 */
export class DemoFixtures {
  /**
   * The tables the kit's own part of the demonstration writes (accounts, tenants, memberships and
   * the images of `DemoImage`): a row there is not a record of the product.
   */
  static readonly KIT_TABLES: ReadonlySet<string> = new Set([
    'users',
    'tenants',
    'tenant_memberships',
    'storages',
  ])

  /**
   * Makes `DemoProject.ready` answer `{ ok: true }` and returns the way back. The specs of the
   * kit's seeder and of `demo:purge` measure the kit's machine, whatever the project's
   * precondition answers today (the skeleton answers `ok: false`).
   */
  static forceReady(): () => void {
    const ready = DemoProject.ready.bind(DemoProject)
    DemoProject.ready = () => ({ ok: true })

    return () => {
      DemoProject.ready = ready
    }
  }

  /** The row count of every table of the connection's schema. */
  static async rowCounts(): Promise<RowCounts> {
    const tables: unknown = await db
      .from('information_schema.tables')
      .whereRaw('table_schema = current_schema()')
      .where('table_type', 'BASE TABLE')
      .select('table_name')
    const counts: Record<string, number> = {}

    for (const { table_name: table } of TableNames.parse(tables)) {
      const rows: unknown = await db.from(table).count('* as count')
      counts[table] = Counts.parse(rows)[0]?.count ?? 0
    }

    return counts
  }

  /** The tables outside `KIT_TABLES` that hold more rows `after` than `before`, sorted. */
  static productTablesGrown(
    before: RowCounts,
    after: RowCounts,
  ): ReadonlyArray<string> {
    return Object.keys(after)
      .filter((table) => !DemoFixtures.KIT_TABLES.has(table))
      .filter((table) => (after[table] ?? 0) > (before[table] ?? 0))
      .sort()
  }
}
