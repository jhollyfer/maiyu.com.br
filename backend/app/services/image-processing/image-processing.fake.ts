import {
  ImageProcessingContract,
  type OptimizedImage,
} from '#services/image-processing/image-processing.contract'

/**
 * The deterministic processor for the unit test: "optimizes" by prefixing a marker, so the spec
 * can assert that the bytes written to the bucket are the processed ones. `refuse()` makes the
 * next calls answer `null`, as a corrupt image or a pixel bomb would.
 */
export class ImageProcessingFake extends ImageProcessingContract {
  static readonly MARKER = new TextEncoder().encode('WEBP:')
  readonly received: Uint8Array[] = []
  private refusing = false

  refuse(): this {
    this.refusing = true
    return this
  }

  optimize(bytes: Uint8Array): Promise<OptimizedImage | null> {
    this.received.push(bytes)
    if (this.refusing) return Promise.resolve(null)

    return Promise.resolve({
      bytes: new Uint8Array([...ImageProcessingFake.MARKER, ...bytes]),
      mimetype: 'image/webp',
      width: 1,
      height: 1,
    })
  }
}
