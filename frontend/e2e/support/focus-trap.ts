import type { Locator, Page } from '@playwright/test'

/**
 * Tab em rajada dentro de um modal (`DECISIONS.md` #991): a guarda do Base UI devolve o foco um
 * quadro depois, e um Tab seguido passava para a página atrás. A prova aperta a tecla `presses`
 * vezes sem pausa e devolve o que recebeu foco fora do popup (as guardas `data-base-ui-focus-guard`
 * não contam: são do mecanismo); vazio é o certo. _doc-lib/playwright.md#docs/input
 * (`keyboard.press`, `delay` 0).
 */
export class FocusTrapProbe {
  static async escapes(
    page: Page,
    popup: Locator,
    key: 'Tab' | 'Shift+Tab',
    presses = 12,
  ): Promise<ReadonlyArray<string>> {
    const handle = await popup.elementHandle()
    if (handle === null) throw new Error('o popup não está na página')
    await page.evaluate((root) => {
      const seen: Array<string> = []
      Reflect.set(window, '__focusEscapes', seen)
      document.addEventListener(
        'focusin',
        (event) => {
          const target = event.target
          if (!(target instanceof HTMLElement)) return
          if (root.contains(target)) return
          if (target.hasAttribute('data-base-ui-focus-guard')) return
          seen.push(target.id || target.textContent?.trim() || target.tagName)
        },
        { capture: true },
      )
    }, handle)
    for (let index = 0; index < presses; index += 1) {
      await page.keyboard.press(key, { delay: 0 })
    }
    return page.evaluate((root): Array<string> => {
      const seen: unknown = Reflect.get(window, '__focusEscapes')
      const escaped: Array<string> = []
      if (Array.isArray(seen)) escaped.push(...seen.map(String))
      if (!root.contains(document.activeElement))
        escaped.push('fim fora do popup')
      return escaped
    }, handle)
  }
}
