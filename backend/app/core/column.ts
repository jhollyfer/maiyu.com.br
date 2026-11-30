import { RichTextDocumentSchema, type RichTextDocument } from '@maiyu/shared'

/**
 * Lucid column options that more than one model uses (`prepare`/`consume`,
 * `backend.md` §4.7). Each model applies them with `@column(<OPTION>)`: the conversion
 * lives in one place, and per-model copies diverged on the first fix.
 */

/**
 * List of strings in a `jsonb` column.
 *
 * `prepare` exists because the Postgres driver receives the raw JavaScript array
 * and answers `invalid input syntax for type json`. `consume`, because the driver
 * returns `jsonb` already deserialized on some paths and as text on
 * others - and what comes from the database is external data: it enters as `unknown` and leaves
 * as `Array<string>` only after being checked (`typescript.md` §2). A row written
 * outside the application with another shape becomes an error on read, not `undefined` on
 * screen.
 */
export const STRING_LIST_COLUMN = {
  prepare(value: ReadonlyArray<string> | null): string {
    return JSON.stringify(value ?? [])
  },

  consume(value: unknown): Array<string> | null {
    let parsed: unknown = value
    if (typeof value === 'string') parsed = JSON.parse(value)

    if (parsed === null || parsed === undefined) return null
    if (!Array.isArray(parsed))
      throw new TypeError('list column: the database returned no array')

    const items: ReadonlyArray<unknown> = parsed
    const list: Array<string> = []

    for (const item of items) {
      if (typeof item !== 'string')
        throw new TypeError('list column: item is not text')
      list.push(item)
    }

    return list
  },
} as const

/**
 * The editor's JSON document in a `jsonb` column (`RichTextDocument`).
 *
 * `prepare` serializes because the Postgres driver would receive a JavaScript object and send
 * it as text of the wrong shape. `consume` reads what comes from the database as external data
 * - it enters as `unknown` and leaves as `RichTextDocument` only after the Zod schema accepts
 * it, so a row written outside the application with another shape fails on read instead of
 * reaching the renderer.
 */
export const RICH_TEXT_COLUMN = {
  prepare(value: RichTextDocument): string {
    return JSON.stringify(value)
  },

  consume(value: unknown): RichTextDocument {
    let parsed: unknown = value
    if (typeof value === 'string') parsed = JSON.parse(value)

    return RichTextDocumentSchema.parse(parsed)
  },
} as const

/**
 * The column that holds a ciphertext of `SecretCryptoContract` (a third party's key per store):
 * `serializeAs: null`, so `serialize()` and `toJSON()` leave it out and it never reaches a response
 * nor a log of the whole row (_doc-lib/lucid.md#serializing-models,
 * https://lucid.adonisjs.com/docs/serializing-models; the page now leads with transformers, and
 * `serializeAs: string | null` is read from the installed type, `@adonisjs/lucid` `types/model.d.ts`).
 * The presenter never maps it either. The value is opened only in the use case that calls the
 * provider, with the column's `purpose`.
 */
export const SEALED_SECRET_COLUMN = { serializeAs: null } as const

/**
 * `bigint` (`int8`) read as `number`. The Postgres driver returns `int8` as a string or a `BigInt`
 * depending on the path, so without `consume` the value goes out quoted and the response schema,
 * which declares a number, refuses it. `Number` holds up to 2^53: nine petabytes when the column is
 * a file size. Base: simple-hub `core/column.ts` (DECISIONS.md #966).
 */
export const BIGINT_NUMBER_COLUMN = {
  consume(value: unknown): number {
    return Number(value)
  },
} as const

/**
 * What Lucid leaves in `$extras` and not in the columns: the result of `withCount`/`withAggregate`,
 * the `pivot_*` columns of a many-to-many relation, and the rows of a raw query. The repository
 * reads them here, and not through `@computed` on the model (`backend.md` §4.7), so the `unknown`
 * the driver hands over becomes the type the reader declares without an `as` (`typescript.md` §2).
 *
 * The `Number()` is required: Postgres returns `COUNT` and `SUM` as `bigint`, which the driver
 * delivers as a string. Base: simple-hub `core/column.ts` (DECISIONS.md #966).
 */
export class LucidExtras {
  /** A `withCount`/`withAggregate` result; absent (or `null`) is `undefined`. */
  static aggregate(
    extras: Readonly<Record<string, unknown>>,
    alias: string,
  ): number | undefined {
    const value = extras[alias]
    if (value === undefined || value === null) return undefined

    return Number(value)
  }

  /**
   * A numeric pivot column. `undefined` is "this read did not come through the relation" and drops
   * out of the JSON; `null` is "it did, and the column is empty". The difference is why there is no
   * generic `?? null` here.
   */
  static pivotNumber(
    extras: Readonly<Record<string, unknown>>,
    column: string,
  ): number | null | undefined {
    const value = extras[`pivot_${column}`]
    if (value === undefined) return undefined
    if (value === null) return null

    return Number(value)
  }

  /** A text pivot column, by the same rule as `pivotNumber`. */
  static pivotText(
    extras: Readonly<Record<string, unknown>>,
    column: string,
  ): string | null | undefined {
    const value = extras[`pivot_${column}`]
    if (value === undefined) return undefined
    if (typeof value === 'string') return value

    return null
  }

  /**
   * The rows of a raw query (`db.from`, `rawQuery`, `count`, `sum`, `groupBy`): the query builder
   * without a model returns `any[]`, and each row comes in as `unknown` and leaves as a record of
   * `unknown` values, narrowed where it is read. What is not a row (no object) is dropped.
   */
  static rows(
    result: ReadonlyArray<unknown>,
  ): Array<Readonly<Record<string, unknown>>> {
    return result.filter((row) => LucidExtras.isRow(row))
  }

  /**
   * The number in the `alias` column of the first row of a raw query (`count('* as total')`, a
   * `nextval`). A missing row or a null value is `0`.
   */
  static firstNumber(result: ReadonlyArray<unknown>, alias: string): number {
    const [row] = LucidExtras.rows(result)

    return Number(row?.[alias] ?? 0)
  }

  private static isRow(
    value: unknown,
  ): value is Readonly<Record<string, unknown>> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
  }
}
