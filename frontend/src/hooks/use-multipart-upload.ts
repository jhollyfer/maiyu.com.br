import * as React from 'react'

import { MultipartUpload, UPLOAD_PHASE } from '#/lib/multipart-upload'
import type { UploadPhase } from '#/lib/multipart-upload'
import type { StoragesFileShowResponse } from '@maiyu/shared'

export type MultipartUploadOptions = {
  /** How many parts upload at the same time (`MultipartUpload.CONCURRENCY` by default). */
  concurrency?: number
}

export type UploadFile = (
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
) => Promise<StoragesFileShowResponse>

export type UseMultipartUpload = {
  upload: UploadFile
  /** Gives up the upload of `file`, if one is in flight. */
  cancel: (file: File) => void
  cancelAll: () => void
}

type UploadEntry = {
  readonly controller: AbortController
  phase: UploadPhase
}

/**
 * The React shell of the chunked upload (`_standards/frontend.md` §4): one `AbortController` per
 * file, so that cancelling, aborting the caller's signal and unmounting all stop the upload the
 * same way. The slicing, the resume and the confirmation live in `lib/multipart-upload.ts`.
 *
 * Giving up aborts the XHR **and** tells the server (`DELETE /storages/:id`): aborting alone
 * leaves the multipart open in the bucket, with its parts billed, until the prune. The `DELETE`
 * only goes while the parts are being sent. Before that there is no id yet, and the upload itself
 * drops the record when `POST /storages` answers; after that the confirmation is in flight, the
 * file may already be whole, and deleting it would race the `complete`. From the lowcodejs
 * `hooks/use-multipart-upload.ts`.
 */
export function useMultipartUpload({
  concurrency = MultipartUpload.CONCURRENCY,
}: MultipartUploadOptions = {}): UseMultipartUpload {
  const uploads = React.useRef(new Map<File, UploadEntry>())

  function cancel(file: File): void {
    const entry = uploads.current.get(file)
    if (!entry) return

    uploads.current.delete(file)
    MultipartUpload.giveUp(file, entry.controller, entry.phase)
  }

  function cancelAll(): void {
    for (const file of [...uploads.current.keys()]) cancel(file)
  }

  React.useEffect(() => {
    const active = uploads.current

    return () => {
      // Leaving the screen is giving up the upload, so the server needs to know too.
      for (const [file, entry] of active)
        MultipartUpload.giveUp(file, entry.controller, entry.phase)
      active.clear()
    }
  }, [])

  async function upload(
    file: File,
    onProgress: (percent: number) => void,
    signal: AbortSignal,
  ): Promise<StoragesFileShowResponse> {
    // The same file chosen again while it uploads: the first upload is given up.
    cancel(file)

    const entry: UploadEntry = {
      controller: new AbortController(),
      phase: UPLOAD_PHASE.OPENING,
    }
    uploads.current.set(file, entry)

    function onAbort(): void {
      if (uploads.current.get(file) === entry) cancel(file)
    }

    if (signal.aborted) onAbort()
    signal.addEventListener('abort', onAbort, { once: true })

    try {
      return await MultipartUpload.run(file, {
        concurrency,
        signal: entry.controller.signal,
        onProgress,
        onPhase: (phase) => {
          entry.phase = phase
        },
      })
    } finally {
      signal.removeEventListener('abort', onAbort)
      if (uploads.current.get(file) === entry) uploads.current.delete(file)
    }
  }

  return { upload, cancel, cancelAll }
}
