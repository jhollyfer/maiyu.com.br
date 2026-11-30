import type { ApplicationService } from '@adonisjs/core/types'

import { ImageProcessingContract } from '#services/image-processing/image-processing.contract'
import ImageProcessingService from '#services/image-processing/image-processing.service'

/**
 * Tells the container who answers for `ImageProcessingContract`: sharp (optional block
 * `image-processing`, DECISIONS.md #968). `bind`, like the clock: the service keeps no
 * per-request state, and its concurrency gate is static, shared by the process
 * (_doc-lib/adonisjs.md#guides/concepts/service-providers,
 * https://docs.adonisjs.com/guides/concepts/service-providers).
 */
export default class ImageProcessingProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    this.app.container.bind(ImageProcessingContract, () =>
      this.app.container.make(ImageProcessingService),
    )
  }
}
