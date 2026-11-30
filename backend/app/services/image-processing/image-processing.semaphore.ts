/**
 * A counting semaphore for work that is expensive per call (decoding an image): without a
 * ceiling, N jobs at once hold N decoded canvases in memory, and the worker dies before the queue
 * concurrency matters. With the `sync` queue adapter the job runs inside the request, and this is
 * the ceiling that keeps simultaneous uploads from doing the same (DECISIONS.md #968).
 *
 * Waiters are served in arrival order, and a task that throws still gives its slot back.
 * Ported from curupira (`services/photo-sanitizer/photo-sanitizer.semaphore.ts`).
 */
export class ImageProcessingSemaphore {
  private free: number
  private readonly waiting: Array<() => void> = []

  constructor(limit: number) {
    if (!Number.isSafeInteger(limit) || limit < 1)
      throw new Error('ImageProcessingSemaphore needs a limit of at least 1')

    this.free = limit
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire()

    try {
      return await task()
    } finally {
      this.release()
    }
  }

  private async acquire(): Promise<void> {
    if (this.free > 0) {
      this.free -= 1

      return
    }

    // The slot is handed over directly by `release`, so `free` is not incremented and
    // decremented in between and no newcomer can overtake the queue.
    await new Promise<void>((resolve) => this.waiting.push(resolve))
  }

  private release(): void {
    const next = this.waiting.shift()

    if (next) {
      next()

      return
    }

    this.free += 1
  }
}
