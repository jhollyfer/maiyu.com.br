import { request, send, HTTPError } from '#/integrations/tanstack-query/http'
import { missingParts, planParts } from '#/lib/chunking'
import type { PartPlan } from '#/lib/chunking'
import { isStorageMimetype } from '#/lib/mimetype'
import { clearResume, readResume, writeResume } from '#/lib/upload-resume'
import { putPart } from '#/lib/upload-transport'
import { m } from '#/paraglide/messages'
import {
  StoragesFileShowResponse,
  StoragesFileUploadResponse,
} from '@maiyu/shared'
import type { StorageMimetype } from '@maiyu/shared'

/**
 * Where an upload is. It decides what giving up means (`useMultipartUpload`): only while the parts
 * are `sending` is there an upload on the server that nothing else will close.
 */
export const UPLOAD_PHASE = {
  OPENING: 'opening',
  SENDING: 'sending',
  COMPLETING: 'completing',
} as const

export type UploadPhase = (typeof UPLOAD_PHASE)[keyof typeof UPLOAD_PHASE]

export type MultipartUploadRun = Readonly<{
  /** How many parts upload at the same time. */
  concurrency: number
  signal: AbortSignal
  onProgress: (percent: number) => void
  onPhase?: (phase: UploadPhase) => void
}>

type UploadedPart = { partNumber: number; etag: string }

/**
 * A file upload, start to finish, on the client side.
 *
 * Three steps, because the binary does not go through the API: `POST /storages`
 * opens it and returns signed URLs, the browser sends each part straight to the
 * bucket, and `POST /storages/:id/complete` confirms. That is what allows large
 * files - an HTTP body of hundreds of megabytes hits the proxy limit before
 * reaching the application - and what allows resuming.
 *
 * Resuming has two halves, and both must exist for it to be worth anything. A
 * network drop is solved by `GET /storages/:id/parts`, which says what the bucket
 * already has. A page reload is solved by `localStorage`, which is where the
 * `storageId` survives - without it the upload would stay open on the server,
 * invisible, and the user would restart from zero a file that is almost
 * entirely there.
 *
 * A class with static methods (`_standards/typescript.md` §6): what depends on the component's
 * life (one controller per file, the abort on unmount) lives in `hooks/use-multipart-upload.ts`.
 */
export class MultipartUpload {
  /**
   * How many parts upload at the same time.
   *
   * Three because the bottleneck is the upload bandwidth, which is shared: more
   * connections do not increase it, they only split the same bandwidth into more
   * pieces and make each part take longer to finish - and a part that does not
   * finish is a part the resume will resend in full.
   */
  static readonly CONCURRENCY = 3

  /** The whole upload of one file; rejects with the signal's reason when it is given up. */
  static async run(
    file: File,
    { concurrency, signal, onProgress, onPhase }: MultipartUploadRun,
  ): Promise<StoragesFileShowResponse> {
    const mimetype = file.type

    if (!isStorageMimetype(mimetype)) {
      throw new Error(
        m.kit_upload_error_type({
          type: file.type || m.kit_upload_unknown_type(),
        }),
      )
    }

    signal.throwIfAborted()
    onPhase?.(UPLOAD_PHASE.OPENING)

    const plan = await MultipartUpload.open(file, mimetype)

    // Already confirmed when we found the upload again: nothing to send.
    if (plan.storage.status === 'UPLOADED') {
      clearResume(file)
      onProgress(100)

      // The plan brings the file without the derived `url`; the record with it
      // comes from `GET /storages/:id`.
      return request(
        StoragesFileShowResponse,
        (api) => api.get('/storages/:id', { params: { id: plan.storage.id } }),
        { signal },
      )
    }

    writeResume(file, {
      storageId: plan.storage.id,
      uploadId: plan.uploadId,
      partSize: plan.partSize,
    })

    // Given up while `POST /storages` was in flight: the record was born meanwhile, and nobody
    // else knows its id.
    if (signal.aborted) {
      await MultipartUpload.discard(file)
      signal.throwIfAborted()
    }

    onPhase?.(UPLOAD_PHASE.SENDING)

    const etags = await MultipartUpload.send(file, plan, {
      concurrency,
      signal,
      onProgress,
    })

    onPhase?.(UPLOAD_PHASE.COMPLETING)

    const storage = await MultipartUpload.complete(
      plan.storage.id,
      plan.uploadId,
      etags,
    )

    clearResume(file)

    return storage
  }

  /**
   * Gives an upload up: aborts it and, when its parts were being sent, drops it on the server.
   * Outside `sending` there is nothing to delete yet (`run` drops the record itself when
   * `POST /storages` answers) or the confirmation is in flight and the file may already be whole.
   */
  static giveUp(
    file: File,
    controller: AbortController,
    phase: UploadPhase,
  ): void {
    controller.abort()
    if (phase !== UPLOAD_PHASE.SENDING) return

    void MultipartUpload.discard(file)
  }

  /**
   * Tells the server to drop the upload of `file` that is still open (`DELETE /storages/:id`, which
   * aborts the multipart of a `PENDING` record, `_standards/backend.md` §5.4) and forgets its
   * resume. Aborting only the XHR would leave the parts in the bucket, billed, until the prune.
   * It never rejects: a failure here leaves the upload exactly as it was, and
   * `node ace storages:prune` sweeps it.
   */
  static async discard(file: File): Promise<void> {
    const saved = readResume(file)
    if (!saved) return

    clearResume(file)

    try {
      await send((api) =>
        api.delete('/storages/:id', { params: { id: saved.storageId } }),
      )
    } catch {
      // Cleanup, not an action the person asked for.
    }
  }

  /**
   * The upload plan: the one of a resumed upload, when there is one, and a new
   * one when there is not.
   *
   * The resumed one may have died on the other side - cancelled in another tab,
   * swept for abandonment -, and a `404` here is not an error: it is just an
   * upload that no longer exists, and the right move is to open another.
   */
  private static async open(
    file: File,
    mimetype: StorageMimetype,
  ): Promise<StoragesFileUploadResponse> {
    const saved = readResume(file)

    if (saved) {
      try {
        return await request(StoragesFileUploadResponse, (api) =>
          api.get('/storages/:id/parts', { params: { id: saved.storageId } }),
        )
      } catch (error) {
        if (!(error instanceof HTTPError) || error.status !== 404) throw error

        clearResume(file)
      }
    }

    return request(StoragesFileUploadResponse, (api) =>
      api.post('/storages', {
        body: { fileName: file.name, mimetype, size: file.size },
      }),
    )
  }

  /**
   * The piece of the file that goes in a `PUT`. The whole-file URL (without
   * `uploadId`) signs the `Content-Type`, and XHR only sends it if the `Blob` has
   * a type; the multipart part signs no type, and sending one would be a header
   * outside the signature, which S3 refuses.
   */
  private static sliceFor(
    file: File,
    part: PartPlan,
    uploadId: string | null,
  ): Blob {
    if (uploadId === null) return file.slice(part.start, part.end, file.type)

    return file.slice(part.start, part.end)
  }

  /**
   * Sends what is missing and returns each part's `ETag`, including the ones that
   * were already there - the confirmation needs the whole list, not only what
   * went up in this session.
   *
   * The outer loop exists because of the batch: a large file does not get all the
   * URLs at once, so when this batch's run out it asks for the next one on the
   * same endpoint as the resume.
   */
  private static async send(
    file: File,
    initial: StoragesFileUploadResponse,
    {
      concurrency,
      signal,
      onProgress,
    }: Pick<MultipartUploadRun, 'concurrency' | 'signal' | 'onProgress'>,
  ): Promise<Array<UploadedPart>> {
    const plan = planParts(file.size, initial.partSize)
    const etags = new Map<number, string>()
    const progress = new Map<number, number>()

    function report() {
      let loaded = 0
      for (const bytes of progress.values()) loaded += bytes

      // A zero-byte file has no way to yield a fraction: it is already whole.
      if (file.size === 0) {
        onProgress(100)
        return
      }

      onProgress(Math.min(100, Math.round((loaded / file.size) * 100)))
    }

    let batch = initial

    for (const part of batch.uploaded) {
      etags.set(part.partNumber, part.etag)
      progress.set(part.partNumber, part.size)
    }

    report()

    while (etags.size < plan.length) {
      const pending = missingParts(plan, [...etags.keys()])
      const urls = new Map(
        batch.parts.map((part) => [part.partNumber, part.url]),
      )
      const ready = pending.filter((part) => urls.has(part.partNumber))

      // The batch ended and a part is still missing: ask for the next one, which comes with
      // freshly signed URLs - the old ones may have expired.
      if (ready.length === 0) {
        batch = await request(StoragesFileUploadResponse, (api) =>
          api.get('/storages/:id/parts', {
            params: { id: initial.storage.id },
          }),
        )

        for (const part of batch.uploaded) {
          etags.set(part.partNumber, part.etag)
          progress.set(part.partNumber, part.size)
        }

        // The server gave neither a new URL nor a new part: insisting would be an endless loop.
        if (batch.parts.length === 0 && etags.size < plan.length) {
          throw new Error(m.kit_upload_error_missing_urls())
        }

        continue
      }

      await MultipartUpload.pool(ready, concurrency, async (part) => {
        const url = urls.get(part.partNumber)

        if (!url) return

        // The backend signs the part's `Content-Length`: the body must be exactly
        // the planned size (`Blob.slice` of `[start, end)`). The browser sends the
        // header on its own from the `Blob`, and a part of any other size would
        // come back `403` from the bucket without saying why.
        const blob = MultipartUpload.sliceFor(file, part, initial.uploadId)

        if (blob.size !== part.end - part.start) {
          throw new Error(m.kit_upload_error_part_size())
        }

        const etag = await putPart(url, blob, {
          signal,
          onProgress: (loaded) => {
            progress.set(part.partNumber, loaded)
            report()
          },
        })

        etags.set(part.partNumber, etag)
        progress.set(part.partNumber, part.end - part.start)
        report()
      })
    }

    return [...etags.entries()]
      .map(([partNumber, etag]) => ({ partNumber, etag }))
      .sort((a, b) => a.partNumber - b.partNumber)
  }

  /**
   * Closes the upload. The parts only go in the body when there was a multipart -
   * the simple `PUT` has no part to confirm.
   */
  private static async complete(
    storageId: string,
    uploadId: string | null,
    parts: ReadonlyArray<UploadedPart>,
  ): Promise<StoragesFileShowResponse> {
    const body: { parts?: Array<UploadedPart> } = {}

    if (uploadId) body.parts = [...parts]

    return request(StoragesFileShowResponse, (api) =>
      api.post('/storages/:id/complete', { params: { id: storageId }, body }),
    )
  }

  /**
   * Runs the tasks with a cap on how many run at once.
   *
   * Workers pulling from a shared queue, and not fixed-size batches: with batches,
   * the whole batch waits for the slowest part before the next one starts, and on
   * an uneven network that is most of the time spent idle.
   */
  private static async pool<TItem>(
    items: ReadonlyArray<TItem>,
    limit: number,
    run: (item: TItem) => Promise<void>,
  ): Promise<void> {
    // A single shared iterator: each `next()` hands the item to one
    // worker and no other sees it again.
    const queue = items.values()

    async function worker() {
      for (const item of queue) {
        await run(item)
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(limit, items.length) }, worker),
    )
  }
}
