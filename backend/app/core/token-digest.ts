import { hash } from 'node:crypto'

/**
 * The sha256 of an opaque value, in hex: the one fingerprint the backend keeps of a token instead
 * of the token (the invite secret, the e-mail change token, the spent refresh token, the limiter
 * keys, the request body of an idempotent call). A fast hash is right here: the value is long and
 * random, so there is nothing to brute-force that a slow hash would protect (that is for
 * passwords, `config/hash.ts`).
 *
 * `crypto.hash` is the one-shot digest for data already in memory (_doc-lib/nodejs.md#api/crypto,
 * https://nodejs.org/docs/latest-v24.x/api/crypto.html, `crypto.hash`).
 */
export class TokenDigest {
  /** 64 hex characters, the width of every `*_hash` column that stores it. */
  static of(value: string): string {
    return hash('sha256', value, 'hex')
  }
}
