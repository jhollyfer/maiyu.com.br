import type { Locator, Page } from '@playwright/test'

/**
 * What a screen of the kit shows while it is not the page yet, by the `data-slot` the kit's own
 * pieces carry (DECISIONS.md #1123). `networkidle` is not a sign of anything
 * (_doc-lib/playwright.md#docs/navigations, `frontend.md` §11.2): the fixture `expectScreen` of
 * `test.ts` waits for `loading` to leave and fails when `status` is there.
 */
export class ScreenState {
  /** What is still loading: the skeleton and the spinner of `components/ui/`, and the pending route. */
  static loading(page: Page): Locator {
    return page.locator(
      '[data-slot="skeleton"], [data-slot="spinner"], [data-slot="route-pending"]',
    )
  }

  /**
   * A status screen of `components/common/route-status/` in the place of the page: access denied,
   * not found, the error of the route, of a load and of a query. A spec that measures one of them
   * believing it is the page passes without having seen the page.
   */
  static status(page: Page): Locator {
    return page.locator(
      '[data-slot="access-denied"], [data-slot="not-found-page"], [data-slot="route-error"], [data-slot="load-error"], [data-slot="query-boundary-fallback"]',
    )
  }
}
