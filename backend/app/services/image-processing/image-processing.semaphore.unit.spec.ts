import { test } from '@japa/runner'

import { ImageProcessingSemaphore } from '#services/image-processing/image-processing.semaphore'

test.group('services > image processing > semaphore (unit)', () => {
  test('never runs more tasks at once than the limit', async ({ assert }) => {
    const gate = new ImageProcessingSemaphore(2)
    let running = 0
    let peak = 0

    await Promise.all(
      Array.from({ length: 6 }, () =>
        gate.run(async () => {
          running += 1
          peak = Math.max(peak, running)
          await new Promise((resolve) => setTimeout(resolve, 5))
          running -= 1
        }),
      ),
    )

    assert.equal(peak, 2)
  })

  test('waiters run in arrival order', async ({ assert }) => {
    const gate = new ImageProcessingSemaphore(1)
    const order: number[] = []

    await Promise.all(
      [1, 2, 3].map((n) =>
        gate.run(async () => {
          order.push(n)
        }),
      ),
    )

    assert.deepEqual(order, [1, 2, 3])
  })

  test('a task that throws gives its slot back', async ({ assert }) => {
    const gate = new ImageProcessingSemaphore(1)

    await assert.rejects(() =>
      gate.run(() => Promise.reject(new Error('boom'))),
    )

    assert.equal(await gate.run(() => Promise.resolve('next')), 'next')
  })

  test('a limit below 1 is refused', ({ assert }) => {
    assert.throws(() => new ImageProcessingSemaphore(0), /at least 1/)
  })
})
