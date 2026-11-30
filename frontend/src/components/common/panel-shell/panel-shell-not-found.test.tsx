// @vitest-environment jsdom

import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { render, screen, within } from '@testing-library/react'
import { fromPartial } from '@total-typescript/shoehorn'
import { describe, expect, it } from 'vitest'

import { homeOf } from '#/lib/areas'
import { m } from '#/paraglide/messages'
import { PLATFORM_ROLE } from '@maiyu/shared'

import { PanelShellContext } from './panel-shell-context'
import type { PanelShellContextValue } from './panel-shell-context'
import { PanelShellNotFound, panelNotFoundRoute } from './panel-shell-not-found'

const SHELL = fromPartial<PanelShellContextValue>({
  account: { platformRole: PLATFORM_ROLE.USER, tenant: null },
})

/**
 * The panel as the project mounts it: the gate with the shell around its `Outlet`, an area, and
 * the wildcard of the area. `shell` false is the gate that draws another shell (the consumer's).
 */
function panel(initialPath: string, shell: boolean = true) {
  const root = createRootRoute({
    notFoundComponent: () => <p>404 da vitrine</p>,
  })
  const gate = createRoute({
    getParentRoute: () => root,
    id: '_private',
    notFoundComponent: PanelShellNotFound,
    component: () => {
      if (!shell) return <Outlet />

      return (
        <PanelShellContext value={SHELL}>
          <div data-testid="shell">
            <Outlet />
          </div>
        </PanelShellContext>
      )
    },
  })
  const area = createRoute({
    getParentRoute: () => gate,
    path: 'administrator',
    component: Outlet,
  })
  const home = createRoute({
    getParentRoute: () => area,
    path: '/',
    component: () => <p>início da área</p>,
  })
  const wildcard = createRoute({
    getParentRoute: () => area,
    path: '$',
    ...panelNotFoundRoute,
  })
  const router = createRouter({
    routeTree: root.addChildren([
      gate.addChildren([area.addChildren([home, wildcard])]),
    ]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  })
  render(<RouterProvider router={router} />)

  return router
}

describe('the wildcard of a panel area', () => {
  it('an address that does not exist in the area is a not found drawn inside the shell', async () => {
    const router = panel('/administrator/does-not-exist')

    const shell = await screen.findByTestId('shell')
    expect(
      await within(shell).findByRole('heading', {
        name: m.kit_not_found_title(),
      }),
    ).toBeDefined()
    expect(screen.queryByText('404 da vitrine')).toBeNull()
    expect(
      router.state.matches.some((match) => match.status === 'notFound'),
    ).toBe(true)
  })

  it('the exit leads to the home of the account, not to the storefront', async () => {
    panel('/administrator/does-not-exist')

    const exit = await screen.findByRole('link', {
      name: m.kit_panel_not_found_home(),
    })

    expect(exit.getAttribute('href')).toBe(homeOf(SHELL.account).to)
  })

  it('an address that exists in the area is not touched', async () => {
    panel('/administrator')

    expect(await screen.findByText('início da área')).toBeDefined()
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('outside the panel shell the exit is the start of the site', async () => {
    panel('/administrator/does-not-exist', false)

    const exit = await screen.findByRole('link', { name: m.kit_back_home() })

    expect(exit.getAttribute('href')).toBe('/')
  })
})
