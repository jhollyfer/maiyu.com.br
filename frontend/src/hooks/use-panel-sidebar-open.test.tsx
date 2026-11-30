// @vitest-environment jsdom
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { usePanelSidebarOpen } from './use-panel-sidebar-open'

/** O estado da sidebar na tela e o gatilho que a abre e fecha, como o `SidebarTrigger` faria. */
function Probe(): React.JSX.Element {
  const sidebar = usePanelSidebarOpen()

  return (
    <div>
      <output aria-label="sidebar">{String(sidebar.open)}</output>
      <button type="button" onClick={() => sidebar.onOpenChange(!sidebar.open)}>
        alternar
      </button>
      <Outlet />
    </div>
  )
}

/** Monta o router e devolve a navegação: `history.push` aceita o caminho cru da rota de teste. */
function mount(initialPath: string): (path: string) => Promise<void> {
  const root = createRootRoute({ component: Probe })
  const list = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <p>lista</p>,
  })
  const pos = createRoute({
    getParentRoute: () => root,
    path: '/pos',
    staticData: { focus: true },
    component: () => <p>pdv</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([list, pos]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  })
  render(<RouterProvider router={router} />)

  return async (path) => {
    await act(async () => {
      router.history.push(path)
    })
    let page = 'pdv'
    if (path === '/') page = 'lista'
    await screen.findByText(page, { selector: 'p' })
  }
}

function sidebarState(): string | null {
  return screen.getByLabelText('sidebar').textContent
}

describe('usePanelSidebarOpen', () => {
  it('on a focus route the sidebar starts collapsed', async () => {
    mount('/pos')
    await screen.findByText('pdv', { selector: 'p' })

    expect(sidebarState()).toBe('false')
  })

  it('leaving the focus route gives back the preference, and a peek on it does not overwrite it', async () => {
    const go = mount('/')
    await screen.findByText('lista', { selector: 'p' })
    expect(sidebarState()).toBe('true')

    await go('/pos')
    expect(sidebarState()).toBe('false')

    // A espiada abre na rota focada e não vira preferência.
    fireEvent.click(screen.getByRole('button', { name: 'alternar' }))
    expect(sidebarState()).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'alternar' }))
    expect(sidebarState()).toBe('false')

    await go('/')
    expect(sidebarState()).toBe('true')
  })

  it('a peek left open does not come back when the person returns to the focus route', async () => {
    const go = mount('/pos')
    await screen.findByText('pdv', { selector: 'p' })

    fireEvent.click(screen.getByRole('button', { name: 'alternar' }))
    expect(sidebarState()).toBe('true')
    await go('/')
    await go('/pos')

    expect(sidebarState()).toBe('false')
  })

  it('a preference set off the focus route survives a visit to it', async () => {
    const go = mount('/')
    await screen.findByText('lista', { selector: 'p' })

    fireEvent.click(screen.getByRole('button', { name: 'alternar' }))
    expect(sidebarState()).toBe('false')

    await go('/pos')
    await go('/')

    expect(sidebarState()).toBe('false')
  })
})
