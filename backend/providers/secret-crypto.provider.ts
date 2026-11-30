import type { ApplicationService } from '@adonisjs/core/types'

import { SecretCryptoContract } from '#services/secret-crypto/secret-crypto.contract'
import SecretCryptoService from '#services/secret-crypto/secret-crypto.service'

/**
 * Tells the container who answers for `SecretCryptoContract`: the framework's `encryption`.
 *
 * `bind`, like `ClockProvider`: the service keeps no state (the key lives in `config/encryption.ts`).
 * A use case's unit spec passes `SecretCryptoFake` in the constructor
 * (_doc-lib/adonisjs.md#guides/concepts/service-providers,
 * https://docs.adonisjs.com/guides/concepts/service-providers).
 */
export default class SecretCryptoProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    this.app.container.bind(SecretCryptoContract, () =>
      this.app.container.make(SecretCryptoService),
    )
  }
}
