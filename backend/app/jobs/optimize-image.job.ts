import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'
import { Job, exponentialBackoff } from '@adonisjs/queue'
import type { JobOptions, RetryConfig } from '@adonisjs/queue/types'

import { queueAdapter } from '#config/queue'
import { JobDispatch, TenantScope } from '#core/tenant-scope'
import { vine } from '#core/validator'
import StoragesFileOptimizeUseCase from '#features/storages/files/optimize/optimize.use-case'

type OptimizeImagePayload = {
  readonly storageId: string
  readonly tenantId: string | null
}
type Adapter = typeof queueAdapter
type Dispatch = (payload: OptimizeImagePayload) => Promise<unknown>

/**
 * Replaces a confirmed image by its web version, outside the request (optional block
 * `image-processing`, DECISIONS.md #968). Dispatched by the `storage:uploaded` listener in
 * `start/events.ts`, after the upload `complete`.
 *
 * The payload is only ids, checked on entry (`backend.md` §4.12): the job rereads the row and
 * acts on what it finds then, never on what the dispatch knew. It runs in the row's tenant
 * (`TenantScope.of`, DECISIONS.md #1010): outside the request no scope is assumed, and a payload
 * naming another tenant than the row's finds nothing. The repeat is harmless, so the
 * queue may retry: the use case is idempotent by state and the original is never broken while it
 * runs (_doc-lib/adonisjs.md#guides/digging-deeper/queues, https://docs.adonisjs.com/guides/digging-deeper/queues).
 */
@inject()
export default class OptimizeImageJob extends Job<OptimizeImagePayload> {
  /**
   * With a worker (Redis, PostgreSQL) a failure waits 5s, 10s, 20s and retries. With `sync` (no
   * Redis nor SMTP, `QueueMode`) the job runs in the API process and `@boringnode/queue` 0.9 retries
   * in a loop with a sleep: no retry there, the next upload is the next chance.
   */
  static retryFor(adapter: Adapter): RetryConfig {
    const retries: Partial<Record<Adapter, RetryConfig>> = {
      sync: { maxRetries: 0 },
    }

    return (
      retries[adapter] ?? {
        maxRetries: 3,
        backoff: exponentialBackoff({ baseDelay: '5s', maxDelay: '1m' }),
      }
    )
  }

  static override options: JobOptions = {
    // The default queue on purpose, like `SendEmailJob`: `node ace queue:work` reads it without a flag.
    retry: OptimizeImageJob.retryFor(queueAdapter),
    // A 50 MP decode takes seconds; minutes means a stuck libvips, and the retry starts over.
    timeout: '2m',
    // The final failure stays a week for whoever reprocesses it; the original keeps being served.
    removeOnFail: { age: '7d' },
  }

  static readonly validator = vine.create(
    vine.object({
      storageId: vine.string().uuid(),
      tenantId: vine.string().uuid().nullable(),
    }),
  )

  /** How the listener hands the job to the queue: the real queue, private so no feature swaps it. */
  private static dispatcher: Dispatch = (payload) =>
    OptimizeImageJob.dispatch(payload).run()

  /**
   * The spec's seam (DECISIONS.md #1013): runs `action` with `dispatch` in place of the queue, so a
   * spec makes the dispatch hang or fail and proves the upload still answers, and puts the queue
   * back after it, whatever happens. Scoped to `action`, never a global assignment; only specs call
   * it.
   */
  static async dispatchingWith<TResult>(
    dispatch: Dispatch,
    action: () => Promise<TResult>,
  ): Promise<TResult> {
    const queue = OptimizeImageJob.dispatcher
    OptimizeImageJob.dispatcher = dispatch
    try {
      return await action()
    } finally {
      OptimizeImageJob.dispatcher = queue
    }
  }

  constructor(private readonly useCase: StoragesFileOptimizeUseCase) {
    super()
  }

  /**
   * What the listener calls, without being awaited: with `sync` the dispatch *is* the run (seconds
   * of decoding), and the upload `complete` that emitted the event must answer now. Losing the
   * optimization costs only the web version (the original stays), so a failure is logged and
   * swallowed (`backend.md` §4.12, an event only for what tolerates loss).
   */
  static enqueue(payload: OptimizeImagePayload): void {
    // `outsideRequest`: with `sync` the job runs inside this call, and so inside the upload's
    // request; it must run as the worker runs it, outside, where only its own `TenantScope.of`
    // reaches the row (DECISIONS.md #1013). A dispatcher that throws before returning its promise
    // (the queue manager not booted, a bad config) lands in the same `catch`, never in `complete`.
    // Read now, not on the next tick: the dispatch of this call is the one in place when it ran.
    const dispatch = OptimizeImageJob.dispatcher
    JobDispatch.outsideRequest(() => dispatch(payload)).catch(
      (error: unknown) => {
        logger.error(
          { err: error, storageId: payload.storageId },
          '[jobs > optimize-image][dispatch][error]',
        )
      },
    )
  }

  async execute(): Promise<void> {
    const { storageId, tenantId } = await OptimizeImageJob.validator.validate(
      this.payload,
    )
    const result = await TenantScope.of(tenantId, () =>
      this.useCase.execute({
        id: storageId,
        logger: logger.child({
          job: 'optimize-image',
          jobId: this.context.jobId,
        }),
      }),
    )

    // The use case already logged the cause; the throw is what makes the queue retry.
    if (result.isLeft()) throw new Error(result.value.code)
  }
}
