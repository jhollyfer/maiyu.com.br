import { BaseModel } from '@adonisjs/lucid/orm'
import { test } from '@japa/runner'

import * as schema from '#database/schema'

/**
 * Every credential column leaves `serialize()` out (`_standards/backend.md` §4.7,
 * `serializeAs: null` in `database/schema_rules.ts`): the response already goes through the
 * presenter, and this is the defense in depth when a model is serialized whole by mistake. The
 * columns come from the generated `database/schema.ts` itself, read through the model
 * definitions and not as text, so what is checked is what `serialize()` will do
 * (_doc-lib/lucid.md#serializing-models, https://lucid.adonisjs.com/docs/serializing-models,
 * "serializeAs: null"; _doc-lib/lucid.md#schema-generation,
 * https://lucid.adonisjs.com/docs/schema-generation, "Schema rules").
 *
 * A credential is a column named `password`, `hash` or `token`, or one ending in `_password`,
 * `_hash`, `_token` or `_digest`: the secret itself or the fingerprint that stands for it
 * (DECISIONS.md #1113). A name that only starts with one of them (`tokenable_id`) is not.
 */
const NAMES = new Set(['password', 'hash', 'token'])
const SUFFIXES = ['_password', '_hash', '_token', '_digest'] as const

class Credentials {
  static isCredential(column: string): boolean {
    return (
      NAMES.has(column) || SUFFIXES.some((suffix) => column.endsWith(suffix))
    )
  }

  /**
   * `<SchemaClass>.<column>` of every credential column that `serialize()` would still write. The
   * generated classes declare no `table` (the model that extends one does), so the class names it.
   */
  static exposed(): ReadonlyArray<string> {
    return Object.values(schema)
      .filter((model) => model.prototype instanceof BaseModel)
      .flatMap((model) => {
        model.boot()

        return [...model.$columnsDefinitions.values()]
          .filter((column) => Credentials.isCredential(column.columnName))
          .filter((column) => column.serializeAs !== null)
          .map((column) => `${model.name}.${column.columnName}`)
      })
  }
}

test.group('database > schema credentials (unit)', () => {
  test('no credential column of the schema is serialized', ({ assert }) => {
    assert.deepEqual(Credentials.exposed(), [])
  })

  test('the credential names are the exact words and the suffixes, not a prefix', ({
    assert,
  }) => {
    assert.isTrue(Credentials.isCredential('password'))
    assert.isTrue(Credentials.isCredential('token_hash'))
    assert.isTrue(Credentials.isCredential('receipt_digest'))
    assert.isFalse(Credentials.isCredential('tokenable_id'))
    assert.isFalse(Credentials.isCredential('hashtag'))
  })
})
