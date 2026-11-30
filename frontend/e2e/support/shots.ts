import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import type { Browser, Page, TestInfo } from '@playwright/test'

import { ResponsiveAudit } from './responsive-audit'

export type Shot = {
  /** The file name, without the size and the extension: `members-list`. */
  readonly name: string
  /** The screen, relative to the `baseURL` of the project. */
  readonly url: string
  /** Where the files go: the evidence folder of the PR (`.evidencias/<n>/`), or `testInfo.outputPath()`. */
  readonly directory: string
  /** The session of who sees the screen: `E2eAccountsStore.stateOf('staff')`. Absent, the visitor. */
  readonly storageState?: string
  readonly colorScheme?: 'light' | 'dark'
  /** What the screen needs before the picture: wait for the list, open the dialog. */
  readonly ready?: (page: Page) => Promise<void>
}

/**
 * The picture of a screen for the evidence of a PR (`tooling.md` §10.1, DECISIONS.md #1124): the
 * same address at the desktop and at the phone, twice as dense, the whole page. It is evidence, not
 * assertion: the comparison of images is `toHaveScreenshot`, which the house does not use.
 *
 * Each size is a context of its own, closed at the end, because `deviceScaleFactor` belongs to the
 * context (_doc-lib/playwright.md#docs/emulation, https://playwright.dev/docs/emulation). `isMobile`
 * and `hasTouch` are said for each size, or they would come from the project the spec runs in and
 * the "desktop" picture taken in the `mobile` project would be a phone 1280 px wide. Before the
 * picture the animations end and the mouse leaves the page, so no hover changes it
 * (_doc-lib/playwright.md#docs/test-snapshots). The file is also attached to the test
 * (_doc-lib/playwright.md#docs/screenshots, https://playwright.dev/docs/screenshots).
 */
export class Shots {
  static readonly sizes = {
    desktop: {
      viewport: { width: 1280, height: 800 },
      isMobile: false,
      hasTouch: false,
    },
    mobile: {
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    },
  } as const

  static readonly scale = 2

  /** Takes the two pictures and answers the files, desktop first. */
  static async capture(
    browser: Browser,
    testInfo: TestInfo,
    shot: Shot,
  ): Promise<ReadonlyArray<string>> {
    mkdirSync(shot.directory, { recursive: true })

    const files: Array<string> = []

    for (const [size, device] of Object.entries(Shots.sizes)) {
      const name = `${shot.name}-${size}.png`
      const path = join(shot.directory, name)
      const context = await browser.newContext({
        ...device,
        baseURL: testInfo.project.use.baseURL,
        deviceScaleFactor: Shots.scale,
        storageState: shot.storageState,
        colorScheme: shot.colorScheme,
      })
      const page = await context.newPage()

      await page.goto(shot.url)
      await shot.ready?.(page)
      await new ResponsiveAudit(page).settle()
      await page.mouse.move(0, 0)
      await page.screenshot({ path, fullPage: true })
      await testInfo.attach(name, { path, contentType: 'image/png' })
      await context.close()

      files.push(path)
    }

    return files
  }
}
