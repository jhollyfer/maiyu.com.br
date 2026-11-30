import { E2eAccountsStore } from './support/accounts'
import { LocalizedPath, PagesList } from './support/pages-list'
import {
  NARROW_VIEWPORT,
  ResponsiveAudit,
  TOUCH_TARGET,
} from './support/responsive-audit'
import { COLOR_SCHEMES, expect, test } from './support/test'

/**
 * The screens of the panel, as each account sees them (`_standards/frontend.md` §11.2,
 * DECISIONS.md #1122): no `serious` or `critical` axe violation in light and in dark, no sideways
 * scroll at 320 px and no touch target under 24 px (WCAG 2.2, 2.5.8). It is where most of the
 * interface lives, and `a11y.spec.ts`, `responsive.spec.ts` and `touch-targets.spec.ts` only open
 * the public pages.
 *
 * The accounts and the screens are the project's: one `## panel: <account>` section of
 * `support/pages.md` per E2E account (`support/project-accounts.ts`), with the routes that account
 * reaches. No role is named here, so the spec is the same whether the project splits access by
 * role, by group or by owner of the record. The session of each account is the one `auth.setup.ts`
 * wrote (_doc-lib/playwright.md#docs/auth, https://playwright.dev/docs/auth, "Multiple signed in
 * roles"); a route the account does not reach fails in `expectScreen`, by the redirect or by the
 * status screen of the kit in its place, instead of "access denied" being measured as if it were
 * the page.
 */
for (const { account, routes } of PagesList.panel()) {
  test.describe(`the panel as ${account}`, () => {
    test.use({
      storageState: E2eAccountsStore.stateOf(E2eAccountsStore.named(account)),
    })

    for (const path of routes) {
      const url = LocalizedPath.of('/pt-br', path)

      for (const scheme of COLOR_SCHEMES) {
        test(`when ${account} opens ${url} in ${scheme}, axe finds no blocking violation`, async ({
          page,
          expectScreen,
          expectNoBlockingViolations,
        }) => {
          await page.emulateMedia({ colorScheme: scheme })
          await page.goto(url)
          await expectScreen(url)

          await expectNoBlockingViolations()
        })
      }

      test(`when ${account} opens ${url} at ${NARROW_VIEWPORT.width}px, it does not scroll sideways and every target is at least ${TOUCH_TARGET}px`, async ({
        page,
        expectScreen,
        expectNoHorizontalScroll,
      }) => {
        await page.setViewportSize(NARROW_VIEWPORT)
        await page.goto(url)
        await expectScreen(url)

        await expectNoHorizontalScroll()
        expect(
          await new ResponsiveAudit(page).smallTouchTargets(TOUCH_TARGET),
          `targets under ${TOUCH_TARGET}px`,
        ).toEqual([])
      })
    }
  })
}
