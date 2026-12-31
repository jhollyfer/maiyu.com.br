import type { Page } from '@playwright/test'

import en from '../messages/en.json' with { type: 'json' }
import ptBR from '../messages/pt-BR.json' with { type: 'json' }
import { FocusTrapProbe } from './support/focus-trap'
import { SIGNED_OUT } from './support/session'
import { COLOR_SCHEMES, expect, test } from './support/test'

/**
 * A casca do painel e a tela de entrada (DECISIONS.md #491, `frontend.md` §8, §10.2): o tema que
 * persiste no cookie, o idioma que mantém a rota, a sidebar que vira gaveta no celular, o link de
 * pular e o axe na entrada, em claro e escuro. A sessão é a do dono (`auth.setup.ts`). O axe das
 * telas do painel, o perfil entre elas, é do `panel-pages.spec.ts`, por conta (DECISIONS.md #1122).
 */

class PanelShellProbe {
  static async selectEnglish(page: Page): Promise<void> {
    const menu = page.getByRole('button', {
      name: ptBR.kit_locale_switcher_label,
    })
    // The compact select can start with the visible language code (`PT: Idioma`).
    const select = page.getByRole('combobox', {
      name: ptBR.kit_locale_switcher_label,
    })
    await expect(menu.or(select)).toBeVisible()

    if (await menu.isVisible()) {
      await menu.click()
      await page.getByRole('menuitemradio', { name: 'English' }).click()
      return
    }

    await select.selectOption('en')
  }
}

test.describe('painel', () => {
  test('o tema escolhido persiste no cookie e vale depois de recarregar', async ({
    page,
    expectHydrated,
  }) => {
    await page.goto('/pt-br/profile')
    await expectHydrated(page.getByRole('heading', { level: 1 }))

    await page
      .getByRole('button', { name: ptBR.kit_panel_toggle_theme })
      .click()
    await page.getByRole('menuitemradio', { name: ptBR.kit_theme_dark }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    await page.reload()

    await expect(page.locator('html')).toHaveClass(/dark/)
  })

  test('trocar o idioma mantém a tela', async ({ page, expectHydrated }) => {
    await page.goto('/pt-br/profile')
    await expectHydrated(page.getByRole('heading', { level: 1 }))

    await PanelShellProbe.selectEnglish(page)

    await expect(page).toHaveURL(/\/en\/profile$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      en.kit_profile_title,
    )
  })

  test.describe('no desktop', () => {
    test.use({ viewport: { width: 1280, height: 800 } })

    test('a sidebar fica à vista', async ({ page, expectHydrated }) => {
      await page.goto('/pt-br/profile')
      await expectHydrated(page.getByRole('heading', { level: 1 }))

      await expect(
        page.getByRole('navigation', {
          name: ptBR.kit_panel_navigation,
          exact: true,
        }),
      ).toBeVisible()
    })
  })

  test.describe('no celular', () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test('a sidebar vira gaveta, aberta pelo botão do cabeçalho', async ({
      page,
      expectHydrated,
    }) => {
      await page.goto('/pt-br/profile')
      await expectHydrated(page.getByRole('heading', { level: 1 }))
      await expect(
        page.getByRole('navigation', {
          name: ptBR.kit_panel_navigation,
          exact: true,
        }),
      ).toBeHidden()

      await page.getByRole('button', { name: ptBR.kit_panel_open_menu }).click()

      await expect(
        page
          .getByRole('dialog')
          .getByRole('link', { name: ptBR.kit_panel_my_profile }),
      ).toBeVisible()
    })

    test('Tab em rajada não sai da gaveta (DECISIONS.md #991)', async ({
      page,
      expectHydrated,
    }) => {
      await page.goto('/pt-br/profile')
      await expectHydrated(page.getByRole('heading', { level: 1 }))

      for (const key of ['Tab', 'Shift+Tab'] as const) {
        for (let sample = 0; sample < 10; sample += 1) {
          await page
            .getByRole('button', { name: ptBR.kit_panel_open_menu })
            .click()
          const drawer = page.getByRole('dialog')
          await expect(drawer).toBeVisible()

          expect(await FocusTrapProbe.escapes(page, drawer, key)).toEqual([])

          await page.keyboard.press('Escape')
          await expect(drawer).toBeHidden()
        }
      }
    })
  })

  test('Tab em rajada não sai do alerta de sair (DECISIONS.md #991)', async ({
    page,
    expectHydrated,
  }) => {
    await page.goto('/pt-br/profile')
    await expectHydrated(page.getByRole('heading', { level: 1 }))

    for (const key of ['Tab', 'Shift+Tab'] as const) {
      for (let sample = 0; sample < 10; sample += 1) {
        await page
          .getByRole('button', { name: ptBR.kit_panel_account_label })
          .click()
        await page
          .getByRole('menuitem', { name: ptBR.kit_sign_out, exact: true })
          .click()
        const alert = page.getByRole('alertdialog')
        await expect(alert).toBeVisible()

        expect(await FocusTrapProbe.escapes(page, alert, key)).toEqual([])

        await alert.getByRole('button', { name: ptBR.kit_cancel }).click()
        await expect(alert).toBeHidden()
      }
    }
  })

  test('o link de pular é o primeiro foco e leva ao conteúdo', async ({
    page,
    expectHydrated,
  }) => {
    await page.goto('/pt-br/profile')
    await expectHydrated(page.getByRole('heading', { level: 1 }))

    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', {
      name: ptBR.kit_panel_skip_to_content,
    })
    await expect(skip).toBeFocused()
    await expect(skip).toBeVisible()
    await page.keyboard.press('Enter')

    await expect(page.getByRole('main')).toBeFocused()
  })
})

test.describe('entrada', () => {
  test.use({ storageState: SIGNED_OUT })

  for (const scheme of COLOR_SCHEMES) {
    test(`a entrada em ${scheme}: o axe não acha violação que bloqueie e nada passa da janela`, async ({
      page,
      expectHydrated,
      expectNoBlockingViolations,
      expectNoHorizontalScroll,
    }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await page.goto('/pt-br/sign-in')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectHydrated(page.getByRole('heading', { level: 1 }))

      await expectNoBlockingViolations()
      await expectNoHorizontalScroll()
    })
  }

  test('a entrada não entra no índice dos buscadores', async ({ page }) => {
    await page.goto('/pt-br/sign-in')

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    )
  })
})
