// @vitest-environment jsdom

import { ReceiptIcon } from '@phosphor-icons/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '#/components/common/theme/theme-provider'
import { TooltipProvider } from '#/components/ui/tooltip'
import type * as Http from '#/integrations/tanstack-query/http'
import type { PanelMenuItem } from '#/lib/panel-menu'
import { renderWithRouter } from '#/lib/render-with-router'
import { m } from '#/paraglide/messages'
import { PLATFORM_ROLE } from '@maiyu/shared'
import type { AccountProfileShowResponse } from '@maiyu/shared'

import { ConsumerShell } from './consumer-shell'

vi.mock('#/integrations/tanstack-query/http', async (importOriginal) => ({
  ...(await importOriginal<typeof Http>()),
  send: () => Promise.resolve(),
}))

const QUERY_CLIENT = new QueryClient({
  defaultOptions: { queries: { retry: false } },
})

const ACCOUNT: AccountProfileShowResponse = {
  id: '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a01',
  name: 'Ana Maria Souza',
  email: 'ana@mail.com',
  phone: null,
  platformRole: PLATFORM_ROLE.USER,
  avatar: null,
  tenant: null,
  capabilities: [],
  isPlatformOwner: false,
}

// O destino é o `/profile` que o router de teste tem: só o filtro e o desenho estão em jogo.
const MENU: ReadonlyArray<PanelMenuItem> = [
  {
    to: '/profile',
    label: 'Meus pedidos',
    icon: ReceiptIcon,
    area: { customer: true },
  },
  {
    to: '/profile',
    label: 'Só da plataforma',
    icon: ReceiptIcon,
    area: { platform: [] },
  },
]

function Shell({
  menu,
  footer,
}: Readonly<{
  menu: ReadonlyArray<PanelMenuItem>
  footer?: React.ReactNode
}>): React.JSX.Element {
  return (
    <QueryClientProvider client={QUERY_CLIENT}>
      <ThemeProvider theme="system">
        <TooltipProvider>
          <ConsumerShell account={ACCOUNT} menu={menu} footer={footer}>
            <p>o conteúdo da tela</p>
          </ConsumerShell>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

function mount(
  menu: ReadonlyArray<PanelMenuItem> = MENU,
  footer?: React.ReactNode,
): void {
  renderWithRouter(
    [
      {
        path: '/profile',
        component: () => <Shell menu={menu} footer={footer} />,
      },
      { path: '/', component: () => <p>dados</p> },
      { path: '/sign-in', component: () => <p>entrada</p> },
    ],
    '/profile',
  )
}

describe('ConsumerShell', () => {
  it('é cabeçalho, main e rodapé irmãos, sem sidebar nem navegação de operação', async () => {
    mount()

    const main = await screen.findByRole('main')
    expect(main.id).toBe('main-content')
    expect(within(main).getByText('o conteúdo da tela')).toBeTruthy()
    expect(screen.getAllByRole('banner')).toHaveLength(1)
    expect(screen.getAllByRole('contentinfo')).toHaveLength(1)
    expect(main.closest('header, footer')).toBeNull()
    expect(document.querySelector('[data-slot="sidebar"]')).toBeNull()
  })

  it('o link de pular leva ao main', async () => {
    mount()

    const skip = await screen.findByRole('link', {
      name: m.kit_panel_skip_to_content(),
    })

    expect(skip.getAttribute('href')).toBe('#main-content')
  })

  it('a navegação mostra só o que a conta vê e marca a tela atual', async () => {
    mount()

    const nav = await screen.findByRole('navigation', {
      name: m.kit_consumer_nav_label(),
    })
    const link = within(nav).getByRole('link', { name: 'Meus pedidos' })

    expect(link.getAttribute('aria-current')).toBe('page')
    expect(within(nav).queryByText('Só da plataforma')).toBeNull()
  })

  it('sem item de navegação, a faixa não existe', async () => {
    mount([])

    await screen.findByRole('main')

    expect(
      screen.queryByRole('navigation', { name: m.kit_consumer_nav_label() }),
    ).toBeNull()
  })

  it('o rodapé traz o que o projeto passou e o crédito', async () => {
    mount(MENU, <a href="/terms">Termos</a>)

    const footer = await screen.findByRole('contentinfo')

    expect(within(footer).getByRole('link', { name: 'Termos' })).toBeTruthy()
    expect(footer.textContent).toContain('Maiyu')
  })

  it('o menu de conta tem o perfil e sair, e a faixa de sem conexão está montada', async () => {
    mount()
    const user = userEvent.setup()

    await user.click(
      await screen.findByRole('button', {
        name: new RegExp(m.kit_panel_account_label()),
      }),
    )

    expect(
      await screen.findByRole('menuitem', { name: m.kit_panel_my_profile() }),
    ).toBeTruthy()
    expect(
      screen.getByRole('menuitem', { name: m.kit_sign_out() }),
    ).toBeTruthy()
    expect(document.querySelector('[data-slot="offline-notice"]')).toBeTruthy()
  })
})
