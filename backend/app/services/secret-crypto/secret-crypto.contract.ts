import type { Secret } from '@adonisjs/core/helpers'

/**
 * A third party's secret kept in the database, encrypted at rest: a store's API key at a
 * provider, the token of an integration each tenant configures. A dump, a backup or a read replica
 * carries the column and never the key (`APP_KEY`), so the secret is not in it
 * (`backend-fastify.md` §10 says the same for the Fastify kit).
 *
 * `purpose` names where the value lives (`payment_accounts.api_key`, better with the row:
 * `payment_accounts.api_key:<tenantId>`) and is bound to the ciphertext: a value copied to another
 * column, or to another store's row, does not open there
 * (_doc-lib/adonisjs.md#guides/security/encryption,
 * https://docs.adonisjs.com/guides/security/encryption, "Purpose-bound encryption").
 *
 * What it is not: a password hash (a password is never read back, `config/hash.ts`) nor end-to-end
 * encryption (the server reads the plaintext to call the provider).
 *
 * The column: `@column({ serializeAs: null })` on the model (`SEALED_SECRET_COLUMN`,
 * `core/column.ts`), so it never reaches a response nor a log of the serialized row; the presenter
 * never maps it. The opened value comes back as `Secret`, which prints `[redacted]` and only gives
 * the text through `release()` at the call that needs it (_doc-lib/adonisjs.md#reference/helpers,
 * https://docs.adonisjs.com/reference/helpers).
 *
 * `abstract class` and not `type`: the container resolves by a token that exists at runtime
 * (_doc-lib/adonisjs.md#guides/concepts/dependency-injection,
 * https://docs.adonisjs.com/guides/concepts/dependency-injection, "Abstract classes as interfaces").
 */
export abstract class SecretCryptoContract {
  /** The ciphertext to store, bound to `purpose`. Never the same twice for the same input. */
  abstract encrypt(plain: string, purpose: string): string

  /**
   * The stored value opened, with the same `purpose` as the write. `null` when it does not open:
   * another purpose, a key that is no longer in `config/encryption.ts`, a byte changed in the
   * database. It does not throw: one unreadable row must not turn a listing into a 500. The caller
   * decides (a `left`, the field shown as not configured) and logs the purpose, never the value.
   */
  abstract decrypt(stored: string, purpose: string): Secret<string> | null
}
