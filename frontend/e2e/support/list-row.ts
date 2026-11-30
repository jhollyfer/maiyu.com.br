import type { Locator, Page } from '@playwright/test'

/**
 * A record of a panel list, as the viewport draws it (DECISIONS.md #1123): a table row on a wide
 * screen, a card of `TableMobileCards` (`[data-slot="table-mobile-cards"] > li`) on the phone. Only
 * the one on screen is returned (_doc-lib/playwright.md#docs/locators,
 * https://playwright.dev/docs/locators#matching-only-visible-elements), so the same spec runs in the
 * three viewport projects without asking which one it is in.
 */
export class ListRow {
  static find(page: Page, text: RegExp): Locator {
    return page
      .getByRole('row', { name: text })
      .or(
        page.locator('[data-slot="table-mobile-cards"] > li', {
          hasText: text,
        }),
      )
      .filter({ visible: true })
  }
}
