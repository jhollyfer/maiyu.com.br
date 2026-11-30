import AxeBuilder from '@axe-core/playwright'
import { expect, test as base } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { ClientAddress } from './client-address'
import { E2eEnv } from './env'
import { ErrorCollector } from './error-collector'
import type { ExpectedApiError } from './error-collector'
import { ResponsiveAudit } from './responsive-audit'
import { ScreenState } from './screen-state'

/** The two color schemes every screen is measured in (`frontend.md` §11.2). */
export const COLOR_SCHEMES = ['light', 'dark'] as const

type Fixtures = {
  /**
   * Opção do teste: o erro de servidor que o spec espera e não reprova (status e endereço da
   * resposta), com o `console.error` que o navegador loga por ela. Só para o que o backend não
   * produz sob demanda (`frontend.md` §11.2); o resto continua reprovando, e declarar sem a
   * resposta vir reprova também. Valor de lista leva o escopo, como a doc manda
   * (_doc-lib/playwright.md#docs/test-fixtures, "Array as an option value"):
   * `test.use({ expectedApiErrors: [[{ status: 503, url: /\/members/ }], { scope: 'test' }] })`.
   * É o mesmo que `errors.allow({ kind: 'api', status, url })` no corpo do teste.
   */
  expectedApiErrors: readonly ExpectedApiError[]
  /**
   * A rede de erros do teste (`error-collector.ts`, DECISIONS.md #1120): `errors.allow(...)` declara
   * o erro que o spec espera (console, `pageerror`, hidratação, 5xx da API, requisição duplicada).
   * O que ninguém declarou reprova no fim do teste, e o declarado que não veio também.
   */
  errors: ErrorCollector
  /** O IP deste teste no `X-Forwarded-For` (`client-address.ts`). */
  clientAddress: string
  /**
   * Põe na mesma rede de erros uma página aberta à mão (`browser.newContext()`),
   * como a do professor: a do fixture `page` já vem vigiada.
   */
  watch: (page: Page) => void
  /** Reprova em violação `serious` ou `critical` na página (`frontend.md` §11.2). */
  expectNoBlockingViolations: () => Promise<void>
  /** Espera o React assumir o elemento: antes disso o clique cai no HTML cru do SSR. */
  expectHydrated: (locator: Locator) => Promise<void>
  /**
   * A tela pedida terminou de carregar e é a que está na tela: há um `h1` que o React já assumiu,
   * nada carregando (`ScreenState.loading`), nenhuma tela de estado do kit no lugar dela (negado,
   * não encontrado, erro: `ScreenState.status`) e o caminho ainda é `path`, ninguém redirecionou.
   * Sem isso o spec mede "acesso negado" como se fosse a página e passa.
   */
  expectScreen: (path: string) => Promise<void>
  /** Reprova se a página ficou mais larga que a janela. */
  expectNoHorizontalScroll: () => Promise<void>
}

/**
 * O `test` da casa (_doc-lib/playwright.md#docs/test-fixtures).
 *
 * `pageerror`, `console.error` da origem do app, erro de hidratação, resposta 5xx da API e
 * requisição duplicada reprovam o teste (`ErrorCollector`): um erro de hidratação não derruba a
 * página, e a falha do servidor numa consulta secundária some atrás de um bloco vazio - é por isso
 * que ninguém os vê sem esta rede.
 */
export const test = base.extend<Fixtures>({
  expectedApiErrors: [[], { option: true }],

  clientAddress: async ({}, provide) => {
    await provide(ClientAddress.random())
  },

  context: async ({ context, clientAddress }, provide) => {
    await ClientAddress.route(context, clientAddress)
    await provide(context)
  },

  errors: async ({ baseURL, expectedApiErrors }, provide) => {
    const collector = new ErrorCollector({
      appUrl: baseURL,
      apiUrl: E2eEnv.apiUrl,
    })
    for (const error of expectedApiErrors)
      collector.allow({ kind: 'api', ...error })

    await provide(collector)

    expect(collector.failures()).toEqual([])
  },

  watch: async ({ errors }, provide) => {
    await provide((page) => errors.watch(page))
  },

  page: async ({ page, watch }, provide) => {
    watch(page)
    await provide(page)
  },

  expectNoBlockingViolations: async ({ page }, provide) => {
    await provide(async () => {
      // `reducedMotion: 'reduce'` antes de medir: em tema escuro a troca de cor ainda em transição
      // mistura o texto com o fundo e o axe acusa `color-contrast` que some na rodada seguinte (flake).
      // Só a mídia muda; o `colorScheme` que o teste emulou fica (_doc-lib/playwright.md#docs/emulation).
      await page.emulateMedia({ reducedMotion: 'reduce' })
      // Animação finita ainda rodando mistura o texto com o fundo e simula uma
      // falha de `color-contrast`: mede só depois que elas terminam.
      await new ResponsiveAudit(page).settle()

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      const blocking = results.violations.filter(
        (violation) =>
          violation.impact === 'serious' || violation.impact === 'critical',
      )

      expect(
        blocking.map(
          (violation) =>
            `${violation.impact} ${violation.id}: ${violation.nodes
              .map((node) => node.target.join(' '))
              .join(' | ')}`,
        ),
      ).toEqual([])
    })
  },

  // `__reactProps$…` é a marca que o React põe no nó que assumiu; a página não
  // tem outro sinal de hidratação, e o `networkidle` que a doc desaconselha não é um.
  expectHydrated: async ({}, provide) => {
    await provide(async (locator) => {
      await expect
        .poll(() =>
          locator.evaluate((element) =>
            Object.keys(element).some((key) => key.startsWith('__reactProps')),
          ),
        )
        .toBe(true)
    })
  },

  expectScreen: async ({ page, expectHydrated }, provide) => {
    await provide(async (path) => {
      const heading = page.getByRole('heading', { level: 1 })

      await expect(heading).toBeVisible()
      await expectHydrated(heading)
      await expect(ScreenState.loading(page)).toHaveCount(0)
      await expect(
        ScreenState.status(page),
        `a status screen of the kit is in the place of ${path}`,
      ).toHaveCount(0)
      expect(new URL(page.url()).pathname).toBe(
        new URL(path, 'http://localhost').pathname,
      )
    })
  },

  expectNoHorizontalScroll: async ({ page }, provide) => {
    await provide(async () => {
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              document.documentElement.scrollWidth <=
              document.documentElement.clientWidth,
          ),
        )
        .toBe(true)
    })
  },
})

export { expect }
