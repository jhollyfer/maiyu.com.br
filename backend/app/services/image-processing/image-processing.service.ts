import sharp from 'sharp'

import {
  ImageProcessingContract,
  type OptimizedImage,
} from '#services/image-processing/image-processing.contract'
import { ImageProcessingSemaphore } from '#services/image-processing/image-processing.semaphore'

/**
 * Re-encodes an uploaded image through `sharp` into the web version (optional block
 * `image-processing`, DECISIONS.md #968). Ported from lowcodejs
 * (`storage-optimization-worker/internal/file-processing`) and curupira (`photo-sanitizer`).
 *
 * - **Pixel ceiling** (`limitInputPixels`): a tiny file can declare a gigantic canvas, and the
 *   sharp default (~268 MP) lets a 60000x60000 PNG of ~40 KB through. 50 MP still covers a 48 MP
 *   phone photo (8000x6000) and refuses the bomb
 *   (_doc-lib/sharp.md#api-constructor, https://sharp.pixelplumbing.com/api-constructor).
 * - **`failOn` stays at the default `'warning'`**: the page tells to keep it "with untrusted input",
 *   and an upload is untrusted. A refused image keeps the original, so being strict costs only the
 *   optimization (DECISIONS.md #969).
 * - **Orientation, then no metadata**: `autoOrient()` applies the EXIF `Orientation` and drops the
 *   tag; the output keeps no metadata because `keepMetadata`/`withMetadata` are not called, and
 *   that is the documented default: "strip all metadata". The GPS of a phone photo leaves the file
 *   (_doc-lib/sharp.md#api-operation, #api-output).
 * - **Reduction**: `fit: 'inside'` with `withoutEnlargement` keeps the ratio and never upscales
 *   (_doc-lib/sharp.md#api-resize).
 */
export default class ImageProcessingService extends ImageProcessingContract {
  static readonly MAX_INPUT_PIXELS = 50_000_000
  /** The longest side of the web version. */
  static readonly MAX_DIMENSION = 2048
  static readonly WEBP_QUALITY = 80
  /** Images decoded at the same time in this process; the rest wait their turn. */
  static readonly MAX_CONCURRENT = 2

  private static readonly gate = new ImageProcessingSemaphore(
    ImageProcessingService.MAX_CONCURRENT,
  )

  static {
    // libvips threads per image: two images at once with every core each would still starve the
    // event loop of the API that runs next to the worker (_doc-lib/sharp.md#api-utility).
    sharp.concurrency(ImageProcessingService.MAX_CONCURRENT)
  }

  async optimize(bytes: Uint8Array): Promise<OptimizedImage | null> {
    return ImageProcessingService.gate.run(() => this.reencode(bytes))
  }

  private async reencode(bytes: Uint8Array): Promise<OptimizedImage | null> {
    if (ImageProcessingService.isAnimatedPng(bytes)) return null

    try {
      const image = sharp(bytes, {
        limitInputPixels: ImageProcessingService.MAX_INPUT_PIXELS,
      })
      // An animated WebP reads as its first frame: the web version would freeze it, and the
      // original would be deleted. `pages` comes from the header, before any pixel is decoded
      // (_doc-lib/sharp.md#api-input, `metadata`).
      const { pages = 1 } = await image.metadata()
      if (pages > 1) return null

      const { data, info } = await image
        .autoOrient()
        .resize(
          ImageProcessingService.MAX_DIMENSION,
          ImageProcessingService.MAX_DIMENSION,
          { fit: 'inside', withoutEnlargement: true },
        )
        .webp({ quality: ImageProcessingService.WEBP_QUALITY })
        .toBuffer({ resolveWithObject: true })

      return {
        bytes: new Uint8Array(data),
        mimetype: 'image/webp',
        width: info.width,
        height: info.height,
      }
    } catch {
      // The decoder refusing the bytes (corrupt, above the ceiling) is the answer, not a failure
      // of ours: the caller keeps the original.
      return null
    }
  }

  /**
   * APNG: a PNG with an `acTL` chunk before the first `IDAT` (the APNG spec). The PNG decoder reads
   * only the default image, so the animation would be lost. The chunks are walked by their length and
   * type, without decoding: the same four letters inside a `tEXt` (a comment, a camera note) are data,
   * not a chunk, and neither mark nor hide the animation.
   */
  static isAnimatedPng(bytes: Uint8Array): boolean {
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
    if (!png.every((byte, index) => bytes[index] === byte)) return false

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    // Each chunk: length (4), type (4), data (length), CRC (4).
    for (let at = png.length; at + 8 <= bytes.byteLength;) {
      const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8))
      if (type === 'acTL') return true
      if (type === 'IDAT' || type === 'IEND') return false

      at += 12 + view.getUint32(at)
    }

    return false
  }
}
