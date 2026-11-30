import type { Locator, Page } from '@playwright/test'

export type TabOptions = {
  /** `Shift+Tab` walks backwards. */
  readonly key?: 'Tab' | 'Shift+Tab'
  /** How many presses before giving up: a page has a finite tab order. */
  readonly presses?: number
}

/** The control that has the focus, by its name, and whether the eye can see that it has it. */
export type FocusRing = { readonly name: string; readonly visible: boolean }

/**
 * The flow by keyboard alone (`frontend.md` §10.2, DECISIONS.md #1123): every control is reached by
 * Tab, in an order that goes and comes back, and shows where the focus is. Each method answers a
 * fact and the spec asserts it (`expect(await Keyboard.tabTo(page, save)).toBe(true)`): a control
 * Tab does not reach is a failure of the screen, not of the helper. The key goes by
 * `page.keyboard.press` (_doc-lib/playwright.md#docs/input, https://playwright.dev/docs/input,
 * "Keys and shortcuts"). The trap of a modal under a burst of Tab is `focus-trap.ts`.
 */
export class Keyboard {
  private static readonly PRESSES = 40

  /** Presses the key until the focus lands on `target` or inside it; `false` when it never does. */
  static async tabTo(
    page: Page,
    target: Locator,
    options: TabOptions = {},
  ): Promise<boolean> {
    const { key = 'Tab', presses = Keyboard.PRESSES } = options

    for (let pressed = 0; pressed < presses; pressed += 1) {
      await page.keyboard.press(key)
      if (await Keyboard.holdsFocus(target)) return true
    }

    return false
  }

  /** Shift+Tab leaves `target` and Tab comes back to it: the order of the focus is reversible. */
  static async roundTrip(page: Page, target: Locator): Promise<boolean> {
    await page.keyboard.press('Shift+Tab')
    const left = !(await Keyboard.holdsFocus(target))
    await page.keyboard.press('Tab')

    return left && (await Keyboard.holdsFocus(target))
  }

  /**
   * The focused control and whether it shows the focus: an outline with a width, or a ring drawn
   * with `box-shadow` (the `focus-visible:ring-*` of shadcn). `outline-none` with no substitute
   * answers `visible: false`.
   */
  static focusRing(page: Page): Promise<FocusRing> {
    return page.evaluate(() => {
      const focused = document.activeElement
      if (!(focused instanceof HTMLElement) || focused === document.body)
        return { name: '', visible: false }

      const style = getComputedStyle(focused)
      const outlined =
        style.outlineStyle !== 'none' &&
        Number.parseFloat(style.outlineWidth) > 0
      const ringed = style.boxShadow !== 'none' && style.boxShadow !== ''
      const name =
        focused.getAttribute('aria-label') ?? focused.textContent ?? ''

      return { name: name.trim(), visible: outlined || ringed }
    })
  }

  private static holdsFocus(target: Locator): Promise<boolean> {
    return target.evaluate(
      (element) =>
        element === document.activeElement ||
        element.contains(document.activeElement),
    )
  }
}
