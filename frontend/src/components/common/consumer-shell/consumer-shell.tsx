import type { LinkProps } from '@tanstack/react-router'
import type * as React from 'react'

import { MaiyuCredit } from '#/components/common/maiyu-credit/maiyu-credit'
import { OfflineNotice } from '#/components/common/offline-notice/offline-notice'
import { QueryBoundary } from '#/components/common/route-status/query-boundary'
import { ConsumerMenu } from '#/lib/consumer-menu'
import type { PanelMenuItem } from '#/lib/panel-menu'
import { m } from '#/paraglide/messages'
import type { AccountProfileShowResponse } from '@maiyu/shared'

import { ConsumerShellHeader } from './consumer-shell-header'

/** O alvo do link de pular e o `id` do `<main>`. */
const MAIN_ID = 'main-content'

type ConsumerShellProps = Readonly<{
  /** A conta da sessão: o `context.account` do `_private`. */
  account: AccountProfileShowResponse
  /** O `CONSUMER_MENU` do projeto (`lib/consumer.ts`); o filtro por conta é daqui. */
  menu: ReadonlyArray<PanelMenuItem>
  /** A rota do perfil da conta, para o menu de conta; padrão `/profile`. */
  profileTo?: NonNullable<LinkProps['to']>
  /** O que o projeto põe no rodapé acima do crédito da Maiyu (links legais, contato). */
  footer?: React.ReactNode
  /** A tela da rota: o `<Outlet />` do layout. */
  children: React.ReactNode
}>

/**
 * A casca da área do cliente, de quem compra e não de quem opera (`frontend.md` §3.4, DECISIONS.md
 * #835, #839): cabeçalho com a marca, a navegação do cliente e o menu da conta; conteúdo numa coluna
 * legível; rodapé com o crédito. Sem sidebar, é o par de consumidor do `PanelShell`, e as duas
 * dividem o menu de conta (`AccountMenu`), o aviso de sem conexão e a fronteira de erro de query.
 *
 * Quem escolhe entre as duas é o `_private/layout.tsx`, pela rota (`ShellChoice`, `lib/shell-choice.ts`).
 * O que é do domínio do projeto (os itens "Meus pedidos", os links do rodapé) entra por prop.
 *
 * Os marcos da página: `<header>` (banner), `<main>` e `<footer>` (contentinfo) irmãos; o link de
 * pular vem antes de tudo e fica `sr-only` até receber foco.
 */
export function ConsumerShell({
  account,
  menu,
  profileTo = '/profile',
  footer,
  children,
}: ConsumerShellProps): React.JSX.Element {
  return (
    <div
      data-slot="consumer-shell"
      className="flex min-h-svh flex-col bg-background"
    >
      <a
        href={'#'.concat(MAIN_ID)}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-supporting focus:font-medium focus:ring-2 focus:ring-ring"
      >
        {m.kit_panel_skip_to_content()}
      </a>
      <OfflineNotice />
      <ConsumerShellHeader
        account={account}
        menu={ConsumerMenu.visible(menu, account)}
        profileTo={profileTo}
      />
      <main
        id={MAIN_ID}
        tabIndex={-1}
        data-slot="consumer-shell-content"
        className="mx-auto flex w-full max-w-column min-w-0 flex-1 flex-col gap-4 p-4 outline-none sm:py-6"
      >
        <QueryBoundary>{children}</QueryBoundary>
      </main>
      <footer
        data-slot="consumer-shell-footer"
        className="flex flex-col items-center gap-2 border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {footer}
        <MaiyuCredit className="text-supporting text-muted-foreground" />
      </footer>
    </div>
  )
}
