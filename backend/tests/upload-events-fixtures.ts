import emitter from '@adonisjs/core/services/emitter'
import type { Group } from '@japa/runner/core'

/**
 * What `emitter.fake()` returns. `@adonisjs/core/events` does not re-export `EventsBuffer` (it lives
 * in `@adonisjs/events`, which is not a direct dependency), so the type comes from the method.
 */
type FakedEvents = ReturnType<typeof emitter.fake>

/**
 * Keeps `storage:uploaded` (`start/events.ts`, DECISIONS.md #968) inside the spec. With the real
 * emitter, a confirmed upload hands the file to whoever listens (the `image-processing` block
 * dispatches its job, which with the `sync` queue runs in the background and reaches the database
 * after the test is over). The spec that confirms an upload fakes the event and, when it cares,
 * asserts on the buffer (_doc-lib/adonisjs.md#guides/digging-deeper/emitter, "Faking events").
 */
export class UploadEvents {
  private static buffer: FakedEvents | null = null

  /** Fakes the event for every test of the group, and gives the real emitter back after each. */
  static silence(group: Group): void {
    group.each.setup(() => {
      UploadEvents.buffer = emitter.fake(['storage:uploaded'])

      return () => {
        UploadEvents.buffer = null
        emitter.restore()
      }
    })
  }

  /** What the faked emitter received in the current test. */
  static emitted(): FakedEvents {
    if (!UploadEvents.buffer)
      throw new Error('UploadEvents.silence(group) must wrap the group')

    return UploadEvents.buffer
  }

  /**
   * Runs one action with the event faked, for a helper that confirms an upload inside a test that
   * did not silence its group. A group already silenced keeps its own buffer.
   */
  static async around<T>(action: () => Promise<T>): Promise<T> {
    if (UploadEvents.buffer) return action()

    emitter.fake(['storage:uploaded'])
    try {
      return await action()
    } finally {
      emitter.restore()
    }
  }
}
