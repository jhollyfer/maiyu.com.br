import type { ApplicationService } from '@adonisjs/core/types'

import { HttpOutboundContract } from '#services/http-outbound/http-outbound.contract'
import HttpOutboundService from '#services/http-outbound/http-outbound.service'

/**
 * Tells the container who answers for `HttpOutboundContract`: the SSRF guard over `node:http`.
 *
 * `bind` and not `singleton`: the guard keeps neither state nor connection (each call opens its own
 * socket, pinned to the address it approved). The use case's unit spec passes `HttpOutboundFake`
 * in the constructor, or swaps the binding with `container.swap(HttpOutboundContract, ...)`
 * (_doc-lib/adonisjs.md#guides/concepts/service-providers,
 * https://docs.adonisjs.com/guides/concepts/service-providers).
 */
export default class HttpOutboundProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    this.app.container.bind(HttpOutboundContract, () =>
      this.app.container.make(HttpOutboundService),
    )
  }
}
