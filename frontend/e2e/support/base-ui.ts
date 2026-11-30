import type { Locator, Page } from '@playwright/test'

/** The type a toast of the kit carries (`toast.success`, `toast.error`...), as Sonner marks it. */
export type ToastType = 'success' | 'error' | 'info' | 'warning' | 'loading'

/**
 * The Base UI primitives the way a spec reaches them (DECISIONS.md #1123). The popup of a select, a
 * combobox, a menu and a dialog is rendered in a portal (_doc-lib/base-ui.md#react/overview/quick-start,
 * https://base-ui.com/react/overview/quick-start, "Portals"), outside the trigger and outside `main`,
 * so the option, the item and the backdrop are looked for from the page, never from the field. Every
 * control is found by role and name (_doc-lib/playwright.md#docs/locators,
 * https://playwright.dev/docs/locators); the toast is the exception, because its type is not in the
 * accessibility tree.
 *
 * The click already waits for the option to be on screen and stable
 * (_doc-lib/playwright.md#docs/actionability): no helper here asserts before acting.
 */
export class BaseUi {
  /** The top left corner of the window, which no dialog, sheet or drawer of the kit covers. */
  private static readonly OUTSIDE = { x: 5, y: 5 } as const

  /** Opens the select by its trigger (`role="combobox"`) and picks the option by its visible name. */
  static async pickOption(
    page: Page,
    trigger: Locator,
    option: string | RegExp,
  ): Promise<void> {
    await trigger.click()
    await page.getByRole('option', { name: option }).click()
  }

  /**
   * Types `search` in the combobox and picks the option that answers it: `option` when the name on
   * the list is not the text typed (the search by code that lists the name).
   */
  static async pickCombobox(
    page: Page,
    input: Locator,
    search: string,
    option: string | RegExp = search,
  ): Promise<void> {
    await input.click()
    await input.fill(search)
    await page.getByRole('option', { name: option }).click()
  }

  /** Opens the menu by its trigger (the actions of a row, the account menu) and picks the item. */
  static async pickMenuItem(
    page: Page,
    trigger: Locator,
    item: string | RegExp,
  ): Promise<void> {
    await trigger.click()
    await page.getByRole('menuitem', { name: item }).click()
  }

  /** The toast of one type, by its text when given: `await expect(BaseUi.toast(page, 'success')).toBeVisible()`. */
  static toast(page: Page, type: ToastType, text?: string | RegExp): Locator {
    const toasts = page.locator(`[data-sonner-toast][data-type="${type}"]`)
    if (text === undefined) return toasts

    return toasts.filter({ hasText: text })
  }

  /** Clicks outside the open popup, on the backdrop: what closes a dialog that is not an alert. */
  static async dismissOutside(page: Page): Promise<void> {
    await page.mouse.click(BaseUi.OUTSIDE.x, BaseUi.OUTSIDE.y)
  }
}
