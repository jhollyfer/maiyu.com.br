import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

import type { BrowserContext, Page } from '@playwright/test'

import { BaseUi } from './support/base-ui'
import { ErrorCollector } from './support/error-collector'
import { Keyboard } from './support/keyboard'
import { ListRow } from './support/list-row'
import { PagesList } from './support/pages-list'
import { ScreenState } from './support/screen-state'
import { Shots } from './support/shots'
import { expect, test } from './support/test'

/**
 * The support of the suite proving itself in a real browser (DECISIONS.md #1120, #1123): the error
 * net and the helpers of `e2e/support/`. No screen of the project is opened: the fake app and the
 * fake API are answered by `route.fulfill`, and the helpers run against markup written here, with
 * the roles the Base UI primitives render (_doc-lib/playwright.md#docs/network, "Handle requests",
 * https://playwright.dev/docs/network). The rules of the net one by one are in
 * `scripts/e2e-error-collector.test.ts`; here it is the wiring to the events of the page.
 */
test.use({ storageState: PagesList.anonymous })

class Probe {
  static readonly app = 'http://app.test'
  static readonly api = 'http://api.test'

  /**
   * A page of the fake app with a collector of its own. It comes from `context.newPage()`, which the
   * fixture does not watch, so what it collects is read by the test instead of failing it.
   */
  static async open(
    context: BrowserContext,
    body: string,
  ): Promise<{ page: Page; collector: ErrorCollector }> {
    const page = await context.newPage()
    const collector = new ErrorCollector({
      appUrl: Probe.app,
      apiUrl: Probe.api,
    })
    collector.watch(page)
    await page.route(`${Probe.app}/**`, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><title>Probe</title><h1>Probe</h1>${body}`,
      }),
    )
    await page.route(`${Probe.api}/**`, (route) => {
      let status = 200
      if (route.request().url().includes('/broken')) status = 503

      return route.fulfill({
        status,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: '{}',
      })
    })
    await page.goto(`${Probe.app}/`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    return { page, collector }
  }
}

test.describe('the error net', () => {
  test('a page that says nothing passes', async ({ context }) => {
    const { collector } = await Probe.open(context, '<p>fine</p>')

    expect(collector.failures()).toEqual([])
  })

  test('a console error of the app fails', async ({ context }) => {
    const { collector } = await Probe.open(
      context,
      '<script>console.error("boom")</script>',
    )

    await expect.poll(() => collector.failures()).toEqual(['console: boom'])
  })

  test('an uncaught error fails', async ({ context }) => {
    const { collector } = await Probe.open(
      context,
      '<script>throw new Error("thrown on purpose")</script>',
    )

    await expect
      .poll(() => collector.failures())
      .toEqual(['pageerror: thrown on purpose'])
  })

  test('a hydration error is named as one, logged or reported', async ({
    context,
  }) => {
    const { collector } = await Probe.open(
      context,
      `<script>
        console.error("Hydration failed because the server rendered HTML didn't match the client.")
        reportError(new Error('Minified React error #418; visit https://react.dev/errors/418'))
      </script>`,
    )

    await expect
      .poll(() => collector.failures())
      .toEqual([
        "hydration: Hydration failed because the server rendered HTML didn't match the client.",
        'hydration: Minified React error #418; visit https://react.dev/errors/418',
      ])
  })

  test('a 5xx of the API fails, and the 2xx beside it does not', async ({
    context,
  }) => {
    const { page, collector } = await Probe.open(context, '')

    await page.evaluate(
      async ({ fine, broken }) => {
        await fetch(fine)
        await fetch(broken)
      },
      { fine: `${Probe.api}/members`, broken: `${Probe.api}/broken` },
    )

    await expect
      .poll(() => collector.failures())
      .toEqual([`api 503: GET ${Probe.api}/broken`])
  })

  test('the same read asked twice by one document fails', async ({
    context,
  }) => {
    const { page, collector } = await Probe.open(context, '')

    await page.evaluate(async (url) => {
      await Promise.all([fetch(url), fetch(url)])
    }, `${Probe.api}/members`)

    await expect
      .poll(() => collector.failures())
      .toEqual([`duplicate: GET ${Probe.api}/members twice in under 1 s`])
  })

  test('the read after a write and the read of the next document are not duplicates', async ({
    context,
  }) => {
    const { page, collector } = await Probe.open(context, '')
    const members = `${Probe.api}/members`

    await page.evaluate(async (url) => {
      await fetch(url)
      await fetch(url, { method: 'POST' })
      await fetch(url)
    }, members)
    await page.reload()
    await page.evaluate(async (url) => {
      await fetch(url)
    }, members)

    expect(collector.failures()).toEqual([])
  })

  test('allow() frees the error the spec expects, and only that one', async ({
    context,
  }) => {
    const { page, collector } = await Probe.open(
      context,
      '<script>console.error("boom")</script>',
    )
    collector.allow({ kind: 'api', status: 503, url: /\/broken/ })

    await page.evaluate(async (url) => {
      await fetch(url)
    }, `${Probe.api}/broken`)

    await expect.poll(() => collector.failures()).toEqual(['console: boom'])
  })

  test('an allowed error that never comes fails', async ({ context }) => {
    const { collector } = await Probe.open(context, '')
    collector.allow({ kind: 'console', text: /never logged/ })

    expect(collector.failures()).toEqual([
      'allowed error not seen: console /never logged/',
    ])
  })

  test('the fixture watches the page of the test: what the spec allowed passes', async ({
    page,
    errors,
  }) => {
    errors.allow({ kind: 'console', text: /^allowed on purpose$/ })
    await page.route('**/kit-support-probe', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Probe</title><h1>Probe</h1><script>console.error("allowed on purpose")</script>',
      }),
    )

    await page.goto('/kit-support-probe')

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })
})

test.describe('BaseUi', () => {
  test('pickOption opens the select and picks the option the portal renders', async ({
    page,
  }) => {
    await page.setContent(`
      <button id="trigger" role="combobox" aria-label="State" aria-expanded="false">Pick</button>
      <script>
        const trigger = document.getElementById('trigger')
        trigger.addEventListener('click', () => {
          const list = document.createElement('div')
          list.setAttribute('role', 'listbox')
          for (const name of ['Amazonas', 'Acre']) {
            const option = document.createElement('div')
            option.setAttribute('role', 'option')
            option.textContent = name
            option.addEventListener('click', () => {
              trigger.textContent = name
              list.remove()
            })
            list.append(option)
          }
          document.body.append(list)
        })
      </script>
    `)

    await BaseUi.pickOption(
      page,
      page.getByRole('combobox', { name: 'State' }),
      'Acre',
    )

    await expect(page.getByRole('combobox', { name: 'State' })).toHaveText(
      'Acre',
    )
    await expect(page.getByRole('listbox')).toHaveCount(0)
  })

  test('pickCombobox types the search and picks the option that answers it', async ({
    page,
  }) => {
    await page.setContent(`
      <input id="city" role="combobox" aria-label="City" />
      <script>
        const input = document.getElementById('city')
        input.addEventListener('input', () => {
          document.querySelector('[role=listbox]')?.remove()
          const list = document.createElement('div')
          list.setAttribute('role', 'listbox')
          for (const name of ['Tabatinga', 'Tefé', 'Manaus'].filter((each) =>
            each.toLowerCase().startsWith(input.value.toLowerCase()),
          )) {
            const option = document.createElement('div')
            option.setAttribute('role', 'option')
            option.textContent = name
            option.addEventListener('click', () => {
              input.value = name
              list.remove()
            })
            list.append(option)
          }
          document.body.append(list)
        })
      </script>
    `)

    await BaseUi.pickCombobox(
      page,
      page.getByRole('combobox', { name: 'City' }),
      'te',
      'Tefé',
    )

    await expect(page.getByRole('combobox', { name: 'City' })).toHaveValue(
      'Tefé',
    )
  })

  test('pickMenuItem opens the menu and picks the item by its name', async ({
    page,
  }) => {
    await page.setContent(`
      <button id="actions" aria-haspopup="menu">Actions</button>
      <output id="picked"></output>
      <script>
        document.getElementById('actions').addEventListener('click', () => {
          const menu = document.createElement('div')
          menu.setAttribute('role', 'menu')
          for (const name of ['Edit', 'Archive']) {
            const item = document.createElement('div')
            item.setAttribute('role', 'menuitem')
            item.tabIndex = -1
            item.textContent = name
            item.addEventListener('click', () => {
              document.getElementById('picked').textContent = name
              menu.remove()
            })
            menu.append(item)
          }
          document.body.append(menu)
        })
      </script>
    `)

    await BaseUi.pickMenuItem(
      page,
      page.getByRole('button', { name: 'Actions' }),
      'Archive',
    )

    await expect(page.getByRole('status')).toHaveText('Archive')
  })

  test('toast finds the toast of one type, by its text', async ({ page }) => {
    await page.setContent(`
      <ol>
        <li data-sonner-toast data-type="success">Saved</li>
        <li data-sonner-toast data-type="error">Could not save</li>
      </ol>
    `)

    await expect(BaseUi.toast(page, 'success')).toHaveText('Saved')
    await expect(BaseUi.toast(page, 'error', /not save/)).toBeVisible()
    await expect(BaseUi.toast(page, 'error', 'Saved')).toHaveCount(0)
  })

  test('dismissOutside clicks the backdrop, never the popup', async ({
    page,
  }) => {
    await page.setContent(`
      <div id="backdrop" style="position: fixed; inset: 0">
        <div role="dialog" aria-label="Edit" style="position: fixed; inset: 25%; background: white">
          <button>Save</button>
        </div>
      </div>
      <script>
        const backdrop = document.getElementById('backdrop')
        backdrop.addEventListener('click', (event) => {
          if (event.target === backdrop) backdrop.remove()
        })
      </script>
    `)
    await expect(page.getByRole('dialog', { name: 'Edit' })).toBeVisible()

    await BaseUi.dismissOutside(page)

    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test.describe('ScreenState', () => {
  test('loading is what is still loading, skeleton or spinner, until it leaves', async ({
    page,
  }) => {
    await page.setContent(`
      <div data-slot="skeleton">.</div>
      <div data-slot="spinner" role="status" aria-label="Loading">.</div>
      <script>
        requestAnimationFrame(() => {
          for (const each of document.querySelectorAll('[data-slot]')) each.remove()
        })
      </script>
    `)

    await expect(ScreenState.loading(page)).toHaveCount(0)
  })

  test('status is the screen the kit shows in the place of the page', async ({
    page,
  }) => {
    await page.setContent(`
      <main><h1>Members</h1></main>
      <div data-slot="access-denied"><h1>Access denied</h1></div>
    `)

    await expect(ScreenState.status(page)).toHaveCount(1)
    await expect(ScreenState.status(page)).toContainText('Access denied')
  })
})

test.describe('Keyboard', () => {
  const BUTTONS = `
    <button>One</button>
    <button>Two</button>
    <button tabindex="-1">Skipped</button>
    <button style="outline: none">Bare</button>
    <button style="outline: none; box-shadow: 0 0 0 2px blue">Ringed</button>
  `

  test('tabTo walks the focus to the control and says it got there', async ({
    page,
  }) => {
    await page.setContent(BUTTONS)
    const ringed = page.getByRole('button', { name: 'Ringed' })

    expect(await Keyboard.tabTo(page, ringed)).toBe(true)

    await expect(ringed).toBeFocused()
  })

  test('tabTo says no when Tab never reaches the control', async ({ page }) => {
    await page.setContent(BUTTONS)

    expect(
      await Keyboard.tabTo(
        page,
        page.getByRole('button', { name: 'Skipped' }),
        {
          presses: 8,
        },
      ),
    ).toBe(false)
  })

  test('tabTo walks backwards with Shift+Tab', async ({ page }) => {
    await page.setContent(BUTTONS)
    const one = page.getByRole('button', { name: 'One' })
    await page.getByRole('button', { name: 'Ringed' }).focus()

    expect(await Keyboard.tabTo(page, one, { key: 'Shift+Tab' })).toBe(true)

    await expect(one).toBeFocused()
  })

  test('focusRing tells the focus the eye can see from the one it cannot', async ({
    page,
  }) => {
    await page.setContent(BUTTONS)

    await Keyboard.tabTo(page, page.getByRole('button', { name: 'One' }))
    expect(await Keyboard.focusRing(page)).toEqual({
      name: 'One',
      visible: true,
    })

    await Keyboard.tabTo(page, page.getByRole('button', { name: 'Bare' }))
    expect(await Keyboard.focusRing(page)).toEqual({
      name: 'Bare',
      visible: false,
    })

    await Keyboard.tabTo(page, page.getByRole('button', { name: 'Ringed' }))
    expect(await Keyboard.focusRing(page)).toEqual({
      name: 'Ringed',
      visible: true,
    })
  })

  test('roundTrip leaves the control with Shift+Tab and comes back with Tab', async ({
    page,
  }) => {
    await page.setContent(BUTTONS)
    const two = page.getByRole('button', { name: 'Two' })
    await Keyboard.tabTo(page, two)

    expect(await Keyboard.roundTrip(page, two)).toBe(true)

    await expect(two).toBeFocused()
  })
})

test.describe('ListRow', () => {
  const LIST = `
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      @media (max-width: 639px) { table { display: none } }
      @media (min-width: 640px) { ul { display: none } }
    </style>
    <table><tbody>
      <tr><td>E2E-notice</td></tr>
      <tr><td>Another</td></tr>
    </tbody></table>
    <ul role="list" data-slot="table-mobile-cards">
      <li>E2E-notice</li>
      <li>Another</li>
    </ul>
  `

  test('finds the table row on a wide screen', async ({ page }) => {
    await page.setViewportSize(Shots.sizes.desktop.viewport)
    await page.setContent(LIST)

    const row = ListRow.find(page, /E2E-notice/)

    await expect(row).toHaveCount(1)
    await expect(row).toHaveJSProperty('tagName', 'TR')
  })

  test('finds the card on the phone', async ({ page }) => {
    await page.setViewportSize(Shots.sizes.mobile.viewport)
    await page.setContent(LIST)

    const row = ListRow.find(page, /E2E-notice/)

    await expect(row).toHaveCount(1)
    await expect(row).toHaveJSProperty('tagName', 'LI')
  })
})

test.describe('Shots', () => {
  test('captures the screen at the desktop and at the phone, twice as dense, and attaches both', async ({
    browser,
  }, testInfo) => {
    const files = await Shots.capture(browser, testInfo, {
      name: 'probe',
      url: 'data:text/html,<meta name="viewport" content="width=device-width"><h1>Probe</h1>',
      directory: testInfo.outputPath('shots'),
    })

    expect(files.map((file) => basename(file))).toEqual([
      'probe-desktop.png',
      'probe-mobile.png',
    ])
    // The width of a PNG is the big-endian integer at byte 16 of the header (IHDR).
    expect(files.map((file) => readFileSync(file).readUInt32BE(16))).toEqual([
      Shots.sizes.desktop.viewport.width * Shots.scale,
      Shots.sizes.mobile.viewport.width * Shots.scale,
    ])
    expect(testInfo.attachments.map((attachment) => attachment.name)).toEqual([
      'probe-desktop.png',
      'probe-mobile.png',
    ])
  })
})
