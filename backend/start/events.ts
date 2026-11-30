/**
 * The events of the kit and their listeners (_doc-lib/adonisjs.md#guides/digging-deeper/emitter,
 * https://docs.adonisjs.com/guides/digging-deeper/emitter: the names and payloads by augmenting
 * `EventsList`, the listeners in the `start/events.ts` preload). Name `<resource>:<participle>`,
 * payload only of ids (`backend.md` §4.12); an event only for a side effect that tolerates loss.
 */
// --- optional: image-processing ---
import emitter from '@adonisjs/core/services/emitter'

import OptimizeImageJob from '#jobs/optimize-image.job'
// --- end optional ---

declare module '@adonisjs/core/types' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- declaration merging requires `interface`
  interface EventsList {
    /**
     * A file became `UPLOADED`. The emitter is the upload `complete`
     * (`features/storages/files/complete/complete.use-case.ts`, right after `claimCompletion`
     * wins), and a project may listen to it too (DECISIONS.md #968). `tenantId` is the row's
     * (`null`: the platform's own file): a listener outside the request declares it with
     * `TenantScope.of` (DECISIONS.md #1010).
     */
    'storage:uploaded': {
      readonly storageId: string
      readonly tenantId: string | null
    }
  }
}

// --- optional: image-processing ---
// The web version of an uploaded image (DECISIONS.md #968): the job rereads the row and skips
// what is not an image, so every confirmed file may go through here.
// Not awaited (`enqueue` returns at once): the `complete` that emitted answers without the job.
emitter.on('storage:uploaded', ({ storageId, tenantId }) => {
  OptimizeImageJob.enqueue({ storageId, tenantId })
})
// --- end optional ---

// The augmentation needs a module, also when the block's imports are stripped.
export {}
