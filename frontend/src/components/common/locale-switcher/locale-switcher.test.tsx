// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LocaleSwitcher } from '#/components/common/locale-switcher/locale-switcher'
import { m } from '#/paraglide/messages'
import type * as Runtime from '#/paraglide/runtime'
import { setLocale } from '#/paraglide/runtime'

vi.mock('#/paraglide/runtime', async (importOriginal) => ({
  ...(await importOriginal<typeof Runtime>()),
  setLocale: vi.fn(),
}))

afterEach(() => {
  vi.clearAllMocks()
})

describe('LocaleSwitcher', () => {
  it('is an icon button named by the label, like the theme toggle', () => {
    render(<LocaleSwitcher />)

    expect(
      screen.getByRole('button', { name: m.kit_locale_switcher_label() }),
    ).toBeTruthy()
  })

  it('when opened, it offers the three languages by their own names', async () => {
    render(<LocaleSwitcher />)

    await userEvent.click(
      screen.getByRole('button', { name: m.kit_locale_switcher_label() }),
    )

    expect(
      await screen.findByRole('menuitemradio', { name: 'Português (Brasil)' }),
    ).toBeTruthy()
    expect(screen.getByRole('menuitemradio', { name: 'Español' })).toBeTruthy()
    expect(screen.getByRole('menuitemradio', { name: 'English' })).toBeTruthy()
  })

  it('when another language is chosen, it switches the locale', async () => {
    render(<LocaleSwitcher />)

    await userEvent.click(
      screen.getByRole('button', { name: m.kit_locale_switcher_label() }),
    )
    fireEvent.click(
      await screen.findByRole('menuitemradio', { name: 'Español' }),
    )

    expect(setLocale).toHaveBeenCalledWith('es')
  })
})
