import { inject } from '@adonisjs/core'
import type { Logger } from '@adonisjs/core/logger'
import { I18n } from '@adonisjs/i18n'

import { left, right, type Either } from '@maiyu/shared'

import HTTPException from '#exceptions/http.exception'
import { StorageRepository } from '#repositories/storage/storage.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { ImageProcessingContract } from '#services/image-processing/image-processing.contract'
import { StorageContract } from '#services/storage/storage.contract'

/**
 * What happened to the file; none of them is a failure:
 * - `optimized`: the row points to the web version and the original left the bucket;
 * - `skipped`: nothing to do (gone, not an image, an end customer's file, already the web
 *   version, whose original is deleted again in case the first deletion failed);
 * - `too-large`: above `MAX_INPUT_BYTES`, the original stays;
 * - `refused`: the decoder refused it (corrupt, pixel bomb, animated), the original stays;
 * - `lost-race`: another run moved the row first, or the file was deleted meanwhile (and then the
 *   web version written here goes with it).
 */
export type OptimizeOutcome =
  'optimized' | 'skipped' | 'too-large' | 'refused' | 'lost-race'

// A job has no HttpContext, so it hands in its child logger (DECISIONS.md #314).
type Payload = { readonly id: string; readonly logger: Logger }
type Response = Either<HTTPException, OptimizeOutcome>

/**
 * Replaces a confirmed image by its web version (optional block `image-processing`,
 * DECISIONS.md #968): reduced, in WebP, without EXIF/GPS. Called by `OptimizeImageJob`, after the
 * upload `complete`, never by a route.
 *
 * The original is never broken while this runs: the web version goes up under a **new** key, the
 * row moves to it in one conditional write (`claimOptimization`), and only then the original is
 * deleted. A read in between gets the original; a read after, the web version, and the URL is
 * signed from the row on every read, so no stored address points to the old key. Deleting the
 * original is the point: a copy left in the bucket would keep the GPS the optimization removed.
 *
 * Idempotent by state, without a column (`backend.md` §4.12, items 13 and 14): the job rereads the
 * row, and a row already on the web version is `skipped` after deleting its original once more
 * (`Storage.replacedPath`): when that deletion fails, the use case answers `left`, the queue
 * retries, and the retry finishes it. The web key is derived from the original's, so two runs at
 * once write the same key; the one that loses the claim leaves it to the winner, and deletes it
 * only when the row is gone (a delete between the write and the claim).
 */
@inject()
export default class StoragesFileOptimizeUseCase {
  /**
   * The largest original read into memory. The upload ceiling is the project's (`UPLOAD_MAX_SIZE`)
   * and can be far above what a photo needs; the pixel ceiling of the processor bounds the decoded
   * canvas, this bounds the compressed bytes held before it.
   */
  static readonly MAX_INPUT_BYTES = 30 * 1024 * 1024

  constructor(
    private readonly storages: StorageRepository,
    private readonly bucket: StorageContract,
    private readonly images: ImageProcessingContract,
    private readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {}

  async execute(payload: Payload): Promise<Response> {
    try {
      const storage = await this.storages.findUploaded(payload.id)

      if (!storage) return right('skipped')

      const replaced = storage.replacedPath()
      if (replaced) {
        await this.bucket.discard(replaced)

        return right('skipped')
      }

      if (!storage.isOptimizable()) return right('skipped')

      const { path, size } = storage.snapshot()

      if (size > StoragesFileOptimizeUseCase.MAX_INPUT_BYTES)
        return right('too-large')

      const image = await this.images.optimize(await this.bucket.read(path))

      if (!image) {
        payload.logger.warn(
          { storageId: storage.id },
          '[storages/files > optimize][refused]',
        )

        return right('refused')
      }

      const web = storage.optimized(
        { size: image.bytes.byteLength },
        this.clock.now().toJSDate(),
      )

      if (!web) return right('skipped')

      const target = web.snapshot().path
      await this.bucket.write(target, image.bytes, image.mimetype)

      if (!(await this.storages.claimOptimization(web, path))) {
        // Moved by another run: the key is the same and the winner's. Gone: nothing points to it.
        const now = await this.storages.findUploaded(storage.id)
        if (now?.snapshot().path !== target) await this.bucket.discard(target)

        return right('lost-race')
      }

      // A failure here answers `left`: the queue retries and the retry deletes it (`replacedPath`).
      await this.bucket.discard(path)

      return right('optimized')
    } catch (error) {
      payload.logger.error(
        { err: error, storageId: payload.id },
        '[storages/files > optimize][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'STORAGES_FILE_OPTIMIZE_ERROR',
        ),
      )
    }
  }
}
