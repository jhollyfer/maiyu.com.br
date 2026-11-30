import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import emitter from '@adonisjs/core/services/emitter'
import { I18n } from '@adonisjs/i18n'

import {
  left,
  right,
  type Either,
  type Merge,
  type StoragesFileShowResponse,
} from '@maiyu/shared'

import type { IdentifierPayload } from '#core/validator'
import type { Storage } from '#domain/storage/storage.entity'
import HTTPException from '#exceptions/http.exception'
import { FileRefusal } from '#features/_shared.file-refusal'
import { StorageRepository } from '#repositories/storage/storage.repository'
import { MultipartContract } from '#services/multipart/multipart.contract'
import { StorageContract } from '#services/storage/storage.contract'
import type { StoragesFileCompletePayload } from '#validators/storages/files.validator'

type Payload = Merge<
  IdentifierPayload,
  Omit<StoragesFileCompletePayload, 'params'>
>
type Response = Either<HTTPException, StoragesFileShowResponse>

/**
 * Closes the upload: reassembles the parts in the bucket and marks the row as `UPLOADED`.
 *
 * This is where "declared" becomes "verified". `POST /storages` trusted the
 * size the client reported - it had no way not to, since the
 * bytes do not pass through here -, and this endpoint compares what
 * **actually** arrived with what was promised (entity rule). If it diverges: the
 * object is deleted, the row dies with it, and the response is `422`.
 *
 * The `mimetype` is not checked because it cannot diverge: it goes into the
 * URL signature, and the bucket refuses a `PUT` whose `Content-Type` does not match
 * what was signed. The size, that one does not - and so it is what
 * checked.
 *
 * What is checked is what is kept (DECISIONS.md #951). A single-part URL stays
 * writable until it expires, so its object is first copied to a fresh key
 * (`StorageContract.seal`), the checks read the copy, the row moves to it in the
 * claim and the staged key is deleted: a later `PUT` on the old URL changes
 * nothing that is served. A multipart needs no copy: `CompleteMultipartUpload`
 * ends the upload id, and with it every part URL.
 *
 * Calling twice is safe, also at the same time. A client that lost the response
 * to a network drop resends the confirmation, and the second returns the same
 * record instead of an "upload already closed" error that would help nobody. Two
 * calls in flight both check, and only one marks: the row turns `UPLOADED`
 * through `StorageRepository.claimCompletion`, and the one that loses deletes its
 * own copy and answers with the winner (`_standards/backend.md` §5.4).
 */
@inject()
export default class StoragesFileCompleteUseCase {
  constructor(
    private readonly bucket: StorageContract,
    private readonly multipart: MultipartContract,
    private readonly storages: StorageRepository,
    private readonly i18n: I18n,
  ) {}

  async execute(payload: Payload): Promise<Response> {
    // The sealed copy this call made and no row keeps yet: an error before the
    // claim would leave it in the bucket with nothing pointing to it.
    let unclaimed: string | null = null

    try {
      const storage = await this.storages.findWritable(payload.id)

      if (!storage) return left(this.notFound())

      if (storage.isUploaded()) return this.present(storage.id)

      const staged = storage.snapshot().path
      let path: string

      try {
        path = await this.settle(storage, payload)
      } catch (error) {
        // A concurrent `complete` that already won closed the multipart, or
        // deleted the staged key this call was about to copy.
        const winner = await this.winner(storage.id)
        if (winner) return right(winner)

        throw error
      }

      if (path !== staged) unclaimed = path

      const metadata = await this.bucket.metadata(path)
      const head = await this.bucket.head(path)
      const completed = storage
        .relocate(path)
        .complete({ contentLength: metadata.contentLength, head }, new Date())

      if (completed.isLeft()) {
        unclaimed = null
        await this.discard(storage, [path, staged])

        return left(FileRefusal.http(completed.value, this.i18n))
      }

      // Of two concurrent calls only one marks the row. From here on the copy
      // has an owner: the row, or this call, which drops it on losing.
      const claimed = await this.storages.claimCompletion(storage)
      unclaimed = null

      // Won: the staged key is what the single-part URL still writes to, and
      // nothing reads it any more. Lost: the copy is nobody's.
      if (path !== staged && claimed) await this.forget(staged)
      if (path !== staged && !claimed) await this.forget(path)

      // Only the call that marked the row tells the rest of the app, once, with ids alone: who
      // listens rereads the row and finds the sealed key (`start/events.ts`, DECISIONS.md #968),
      // in the row's tenant, which a job has to declare (`TenantScope.of`, DECISIONS.md #1010).
      if (claimed)
        await emitter.emit('storage:uploaded', {
          storageId: storage.id,
          tenantId: storage.snapshot().tenantId,
        })

      return this.present(storage.id)
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[storages/files > complete][error]',
      )

      if (unclaimed) await this.forget(unclaimed)

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'STORAGES_FILE_COMPLETE_ERROR',
        ),
      )
    }
  }

  /**
   * Brings the object to the key where it is checked and kept.
   *
   * Multipart ends at `complete`: the upload id is gone, and so are the part
   * URLs, so the assembled object stays where it is. When closing fails because a
   * concurrent call already closed the same upload, the object is there and the
   * checks go on over it; with no object, the failure is real and goes up.
   *
   * A single-part URL has no upload to close, so the object is sealed: copied to a
   * fresh key, the one the checks read and the row keeps.
   */
  private async settle(storage: Storage, payload: Payload): Promise<string> {
    const { path, uploadId } = storage.snapshot()

    if (!uploadId) return this.bucket.seal(path)

    try {
      await this.multipart.complete(path, uploadId, payload.parts ?? [])
    } catch (error) {
      const assembled = await this.bucket.metadata(path).catch(() => null)
      if (!assembled) throw error
    }

    return path
  }

  /** The record a concurrent `complete` already marked, or `null` while nobody has. */
  private async winner(id: string): Promise<StoragesFileShowResponse | null> {
    const current = await this.storages.findWritable(id)
    if (!current?.isUploaded()) return null

    const detail = await this.storages.detail(id)
    if (!detail) return null

    return this.bucket.withUrl(detail)
  }

  /** The row as it now stands, the claim's or the winner's, with the signed `url`. */
  private async present(id: string): Promise<Response> {
    const detail = await this.storages.detail(id)

    if (!detail) return left(this.notFound())

    return right(await this.bucket.withUrl(detail))
  }

  /** Deletes a key nobody reads; failing to is garbage in the bucket, not an error of the request. */
  private async forget(path: string): Promise<void> {
    try {
      await this.bucket.discard(path)
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[storages/files > complete][forget][error]',
      )
    }
  }

  /**
   * Deletes what was uploaded wrong, binaries and row.
   *
   * The row dies with it because it no longer describes anything: a `PENDING` whose
   * object was deleted can never be confirmed, and would stay forever
   * occupying an id that someone might try to attach. A row a concurrent
   * `complete` already marked is that call's answer, and stays (`deletePending`).
   */
  private async discard(
    storage: Storage,
    paths: ReadonlyArray<string>,
  ): Promise<void> {
    try {
      for (const path of new Set(paths)) await this.bucket.discard(path)

      await this.storages.deletePending(storage.id)
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[storages/files > complete][discard][error]',
      )
    }
  }

  private notFound(): HTTPException {
    return HTTPException.NotFound(
      this.i18n.t('files.not_found'),
      'STORAGE_NOT_FOUND',
    )
  }
}
