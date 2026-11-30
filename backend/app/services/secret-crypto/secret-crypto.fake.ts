import { Secret } from '@adonisjs/core/helpers'

import { SecretCryptoContract } from '#services/secret-crypto/secret-crypto.contract'

/**
 * The double for a use case's unit spec: no `APP_KEY`, same contract. The stored value is an opaque
 * handle (`sealed:<n>`), never the plaintext, and it opens only with the purpose it was written
 * with, so a spec that mixes up two columns fails here as it would in production.
 * `secret-crypto.unit.spec.ts` runs the same cases against it and against the service.
 */
export class SecretCryptoFake extends SecretCryptoContract {
  private readonly vault = new Map<
    string,
    { readonly purpose: string; readonly plain: string }
  >()

  encrypt(plain: string, purpose: string): string {
    if (purpose.trim() === '')
      throw new TypeError('secret-crypto: the purpose is required')

    const handle = `sealed:${this.vault.size + 1}`
    this.vault.set(handle, { purpose, plain })

    return handle
  }

  decrypt(stored: string, purpose: string): Secret<string> | null {
    const entry = this.vault.get(stored)
    if (!entry || entry.purpose !== purpose) return null

    return new Secret(entry.plain)
  }
}
