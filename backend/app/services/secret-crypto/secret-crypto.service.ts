import { Secret } from '@adonisjs/core/helpers'
import encryption from '@adonisjs/core/services/encryption'

import { SecretCryptoContract } from '#services/secret-crypto/secret-crypto.contract'

/**
 * The secret at rest on the framework's `encryption` (AES-256-GCM of `config/encryption.ts`, key
 * `APP_KEY`): the algorithm, the IV, the authentication tag and the key rotation are the
 * framework's, not a second cipher of the kit. Rotating the key is the list of `keys` in the config
 * (the first encrypts, all decrypt), and the old key leaves only after the rows it sealed were
 * re-encrypted (_doc-lib/adonisjs.md#guides/security/encryption,
 * https://docs.adonisjs.com/guides/security/encryption, "Key rotation"; the doc-lib's line: the
 * return of `decrypt` is checked against `null`, every cipher has a `purpose`).
 */
export default class SecretCryptoService extends SecretCryptoContract {
  encrypt(plain: string, purpose: string): string {
    return encryption.encrypt(plain, {
      purpose: SecretCryptoService.scoped(purpose),
    })
  }

  decrypt(stored: string, purpose: string): Secret<string> | null {
    const opened = encryption.decrypt<unknown>(
      stored,
      SecretCryptoService.scoped(purpose),
    )
    if (typeof opened !== 'string') return null

    return new Secret(opened)
  }

  /**
   * Without a purpose the value would open anywhere: an empty one is a programming error, caught
   * on the first write and not in production data.
   */
  private static scoped(purpose: string): string {
    if (purpose.trim() === '')
      throw new TypeError('secret-crypto: the purpose is required')

    return purpose
  }
}
