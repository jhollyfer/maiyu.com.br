import { PagesList } from './support/pages-list'
import { expect, test } from './support/test'

test.use({ storageState: PagesList.anonymous })

// _doc-lib/playwright.md#docs/locators https://playwright.dev/docs/locators
// The fragment itself is the focus target, both on the landing page and in the contact card.
for (const path of ['/pt-br', '/pt-br/services/mvp', '/pt-br/contact']) {
  test(`atalhos em ${path} mantêm o rascunho e só a saída pede confirmação`, async ({
    page,
    expectScreen,
  }) => {
    await page.goto(path)
    await expectScreen(path)

    const draft = 'Projeto de teste'
    const message = page.getByRole('textbox', { name: /^Mensagem/ })
    const dialog = page.getByRole('alertdialog')
    const target = page.locator('#contato')
    const shortcut = page.getByRole('link', { name: 'Ir ao formulário' })
    await message.fill(draft)
    await shortcut.press('Enter')
    await expect(page).toHaveURL(`${path}#contato`)
    await expect(target).toBeFocused()
    await expect(dialog).toHaveCount(0)
    await expect(message).toHaveValue(draft)

    const footer = page.getByRole('contentinfo')
    await footer.getByRole('link', { name: 'Portfólio' }).click()
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page).toHaveURL(`${path}#contato`)
    await expect(message).toHaveValue(draft)
  })
}
