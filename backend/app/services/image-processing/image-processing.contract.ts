/** The web version of an uploaded image: what replaces the original in the bucket. */
export type OptimizedImage = {
  readonly bytes: Uint8Array
  readonly mimetype: 'image/webp'
  readonly width: number
  readonly height: number
}

/**
 * The image processing contract (_standards/solid.md §2): decoding and re-encoding is external
 * I/O (a native library), so the use case depends on this, the provider binds the concrete one
 * and the unit test passes the `ImageProcessingFake`.
 *
 * `abstract class` and not `type`: it serves as a container token and as a type at the same time.
 * The concrete one is `ImageProcessingService` (sharp), bound in
 * `providers/image-processing.provider.ts` (optional block `image-processing`, DECISIONS.md #968).
 */
export abstract class ImageProcessingContract {
  /**
   * The image reduced to the web size, in WebP, already turned to its visual orientation and
   * without any embedded metadata (EXIF, GPS, XMP, IPTC, ICC). `null` when the bytes are not an
   * image the decoder accepts, declare a canvas above the pixel ceiling (a decompression bomb),
   * or are animated (WebP with more than one frame, APNG), whose web version would freeze on the
   * first frame: the caller keeps the original and does not retry.
   */
  abstract optimize(bytes: Uint8Array): Promise<OptimizedImage | null>
}
