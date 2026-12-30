// @vitest-environment jsdom

import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CitySwitcher,
  CitySwitcherLocate,
  CitySwitcherNotice,
  CitySwitcherSelect,
} from '#/components/common/city-switcher/city-switcher'
import { CityCookie } from '#/lib/city-cookie'
import { Geolocate } from '#/lib/geolocation'
import type { Coordinates, GeolocationFailure } from '#/lib/geolocation'
import { m } from '#/paraglide/messages'
import { left, right } from '@maiyu/shared'
import type { Either } from '@maiyu/shared'

const navigate = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ navigate }),
  useLocation: () => '/tabatinga/agenda',
}))

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  document.cookie = `${CityCookie.NAME}=; max-age=0; path=/`
})

const CITIES = [
  {
    slug: 'benjamin-constant',
    name: 'Benjamin Constant',
    latitude: -4.3833,
    longitude: -70.0333,
  },
  {
    slug: 'tabatinga',
    name: 'Tabatinga',
    latitude: -4.2536,
    longitude: -69.9378,
  },
]

function setup() {
  render(
    <CitySwitcher cities={CITIES}>
      <CitySwitcherSelect />
      <CitySwitcherLocate />
      <CitySwitcherNotice />
    </CitySwitcher>,
  )
}

function reading(outcome: Either<GeolocationFailure, Coordinates>) {
  return vi.spyOn(Geolocate, 'current').mockResolvedValue(outcome)
}

describe('CitySwitcher', () => {
  it('shows the city of the URL as the current one', () => {
    setup()

    const select = screen.getByRole('combobox', {
      name: m.kit_city_switcher_label(),
    })
    expect(select.textContent).toContain('Tabatinga')
  })

  it('goes to the same page in the chosen city and remembers the choice', async () => {
    setup()
    await userEvent.click(
      screen.getByRole('combobox', { name: m.kit_city_switcher_label() }),
    )
    await userEvent.click(
      await screen.findByRole('option', { name: 'Benjamin Constant' }),
    )

    expect(navigate).toHaveBeenCalledWith({
      href: '/benjamin-constant/agenda',
    })
    expect(document.cookie).toContain(`${CityCookie.NAME}=benjamin-constant`)
  })

  it('does nothing, and writes no cookie, when the chosen city is the current one', async () => {
    setup()
    await userEvent.click(
      screen.getByRole('combobox', { name: m.kit_city_switcher_label() }),
    )
    await userEvent.click(
      await screen.findByRole('option', { name: 'Tabatinga' }),
    )

    expect(navigate).not.toHaveBeenCalled()
    expect(document.cookie).not.toContain(`${CityCookie.NAME}=`)
  })

  it('asks the browser for nothing on mount: no permission prompt before the click', () => {
    const current = reading(right({ latitude: 0, longitude: 0 }))

    setup()

    expect(current).not.toHaveBeenCalled()
  })

  it('"usar minha localização" goes to the nearest city and remembers it', async () => {
    const user = userEvent.setup()
    reading(right({ latitude: -4.38, longitude: -70.03 }))
    setup()

    await user.click(screen.getByRole('button', { name: m.kit_city_locate() }))

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({
        href: '/benjamin-constant/agenda',
      })
    })
    expect(document.cookie).toContain(`${CityCookie.NAME}=benjamin-constant`)
  })

  it.each([
    ['denied', m.kit_city_locate_denied()],
    ['unavailable', m.kit_city_locate_unavailable()],
    ['timeout', m.kit_city_locate_unavailable()],
    ['unsupported', m.kit_city_locate_unavailable()],
  ] as const)(
    'a %s reading keeps the current city and says so quietly',
    async (failure, text) => {
      const user = userEvent.setup()
      reading(left(failure))
      setup()

      await user.click(
        screen.getByRole('button', { name: m.kit_city_locate() }),
      )

      expect((await screen.findByRole('status')).textContent).toBe(text)
      expect(navigate).not.toHaveBeenCalled()
      expect(document.cookie).not.toContain(`${CityCookie.NAME}=`)
    },
  )

  it('without CitySwitcherLocate there is no geolocation button at all', () => {
    render(
      <CitySwitcher cities={CITIES}>
        <CitySwitcherSelect />
      </CitySwitcher>,
    )

    expect(
      screen.queryByRole('button', { name: m.kit_city_locate() }),
    ).toBeNull()
  })

  it('renders the same HTML on the server and in the browser: no mismatch on hydration', async () => {
    const tree = (
      <CitySwitcher cities={CITIES}>
        <CitySwitcherSelect />
        <CitySwitcherLocate />
        <CitySwitcherNotice />
      </CitySwitcher>
    )
    const container = document.createElement('div')
    container.append(
      document.createRange().createContextualFragment(renderToString(tree)),
    )
    document.body.append(container)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})

    await act(async () => {
      hydrateRoot(container, tree)
    })

    expect(container.textContent).toContain('Tabatinga')
    expect(errors).not.toHaveBeenCalled()
    container.remove()
  })
})
