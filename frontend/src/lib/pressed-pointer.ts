/**
 * Whether a pointer (mouse, finger, pen) is held down, and a way to wait for it to be let go.
 *
 * Why it exists: with `mode: 'onTouched'` a field validates on blur, and pressing the next control
 * blurs it on the `mousedown`. The error that appears pushes everything below it down before the
 * `mouseup`, so the press and the release land on different elements and the browser fires no
 * `click`: the terms checkbox, or the submit button, simply did not respond (delivery audit, three
 * times out of three, DECISIONS.md #851). Holding the blur validation until the pointer is released
 * (and the `click` has gone out) keeps the layout still during the press; a keyboard blur, with no
 * pointer held, validates at once.
 *
 * Pointer Events (_doc-lib/MDN Pointer events, https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events):
 * `pointerdown` comes before the `mousedown` that moves the focus, and `pointerup`/`pointercancel`
 * end every press, so the three on `window`, in the capture phase, see all of them. `pointerup` is
 * followed by `mouseup` and `click` in the same dispatch; a task queued from it runs after them.
 */
export class PressedPointer {
  static #pressed = 0
  static #waiting: Array<() => void> = []
  static #installed = false

  /** Runs `run` now, or right after the held pointer is released. */
  static afterRelease(run: () => void): void {
    PressedPointer.#install()

    if (PressedPointer.#pressed === 0) {
      run()
      return
    }

    PressedPointer.#waiting.push(run)
  }

  static #install(): void {
    if (PressedPointer.#installed || typeof window === 'undefined') return
    PressedPointer.#installed = true

    window.addEventListener(
      'pointerdown',
      () => {
        PressedPointer.#pressed += 1
      },
      { capture: true },
    )

    for (const type of ['pointerup', 'pointercancel']) {
      window.addEventListener(type, PressedPointer.#release, { capture: true })
    }
  }

  static #release(): void {
    PressedPointer.#pressed = Math.max(0, PressedPointer.#pressed - 1)
    if (PressedPointer.#pressed > 0) return

    const waiting = PressedPointer.#waiting
    PressedPointer.#waiting = []

    // After the `mouseup` and the `click` that follow this event.
    setTimeout(() => {
      for (const run of waiting) run()
    }, 0)
  }
}
