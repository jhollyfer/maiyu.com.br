import type { LinkProps } from '@tanstack/react-router'
import * as React from 'react'

import { MaiyuCredit } from '#/components/common/maiyu-credit/maiyu-credit'
import { OfflineNotice } from '#/components/common/offline-notice/offline-notice'
import { ProfileIncompleteNotice } from '#/components/common/profile-incomplete-notice/profile-incomplete-notice'
import { NotFoundPageServerError } from '#/components/common/route-status/not-found-page-server-error'
import { QueryBoundary } from '#/components/common/route-status/query-boundary'
import { SidebarInset, SidebarProvider } from '#/components/ui/sidebar'
import { usePanelSidebarOpen } from '#/hooks/use-panel-sidebar-open'
import { cn } from '#/lib/cn'
import { PanelMenu } from '#/lib/panel-menu'
import type { PanelMenuGroup } from '#/lib/panel-menu'
import { m } from '#/paraglide/messages'
import type { AccountProfileShowResponse } from '@maiyu/shared'

import { PanelShellContext, usePanelShellContext } from './panel-shell-context'

/** O alvo do link de pular e o `id` do `<main>` que o `SidebarInset` desenha. */
const MAIN_ID = 'main-content'

type PanelShellProps = Readonly<{
  /** A conta da sessão: o `context.account` do `_private`. */
  account: AccountProfileShowResponse
  /** O `PANEL_MENU` do projeto (`lib/panel.ts`); o filtro por conta é daqui. */
  menu: ReadonlyArray<PanelMenuGroup>
  /** Contador por item, pelo `to`: a consulta é do projeto, o número chega por aqui. */
  badges?: Readonly<Partial<Record<string, number>>>
  /**
   * Os campos do perfil que faltam para alguma função da conta (DECISIONS.md #799): o projeto os lê do
   * recurso que os exige e o painel mostra o aviso "complete o seu perfil" no topo do conteúdo. Vazio,
   * sem aviso.
   */
  profilePending?: ReadonlyArray<string>
  /** O rótulo do projeto por campo pendente; sem ele vale o `FIELD_LABELS` do `shared/`. */
  profileFieldLabels?: Readonly<Record<string, string>>
  /** A rota do perfil da conta, para o aviso e para o menu de conta; padrão `/profile`. */
  profileTo?: NonNullable<LinkProps['to']>
  /** `PanelShellSidebar` e `PanelShellInset`, na ordem em que aparecem. */
  children: React.ReactNode
}>

/**
 * A casca do painel autenticado (DECISIONS.md #491): a sidebar, o cabeçalho com a trilha, o menu de
 * conta e a área do conteúdo, a mesma em todo projeto (só o tema muda). Compound: o layout do
 * `_private` monta `PanelShellSidebar` e `PanelShellInset` com `PanelShellHeader` e
 * `PanelShellContent` dentro, e o menu e a conta vêm por contexto.
 *
 * Só depende da API pública do `ui/sidebar` do registry do shadcn (`SidebarProvider`, `Sidebar`,
 * `SidebarMenuButton`, `SidebarInset`, `SidebarTrigger`, `useSidebar`), na versão do `shadcn` de
 * `kit.deps.json` (_doc-lib/shadcn.md#sidebar, https://ui.shadcn.com/docs/components/base/sidebar).
 * O projeto não edita o `ui/sidebar` além das linhas `// casa:`; um `ui/sidebar` com outra API
 * quebra o `tsc` do kit, que é onde o desvio aparece.
 *
 * O link de pular vem antes de tudo: sr-only até receber foco, e não `display: none`, que o tiraria
 * da ordem de tabulação e de quem ele serve.
 */
export function PanelShell({
  account,
  menu,
  badges = {},
  profilePending = [],
  profileFieldLabels,
  profileTo = '/profile',
  children,
}: PanelShellProps): React.JSX.Element {
  // Sem `useMemo`: o React Compiler memoiza o objeto pelo que ele lê.
  const value = {
    account,
    menu: PanelMenu.visible(menu, account),
    badges,
    profilePending,
    profileFieldLabels,
    profileTo,
  }
  // Controlada: a rota com `staticData.focus` recolhe a sidebar sem gravar a escolha de ninguém.
  const sidebar = usePanelSidebarOpen()

  return (
    // `h-svh`, não `min-h-svh`: uma altura que cresce não limita ninguém, e a `PageShell` das telas
    // nunca conseguiria fixar o rodapé. A altura fixa dá o teto, e o que rola é a área de cada tela.
    <SidebarProvider
      data-slot="panel-shell"
      className="h-svh overflow-hidden"
      open={sidebar.open}
      onOpenChange={sidebar.onOpenChange}
    >
      <PanelShellContext value={value}>
        <a
          href={'#'.concat(MAIN_ID)}
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-supporting focus:font-medium focus:ring-2 focus:ring-ring"
        >
          {m.kit_panel_skip_to_content()}
        </a>
        {children}
      </PanelShellContext>
    </SidebarProvider>
  )
}

/**
 * O `<main>` ao lado da sidebar. `min-w-0` é o par horizontal de `min-h-0`: um item flex não encolhe
 * abaixo do conteúdo, e uma tabela larga empurrava a página para fora da tela, onde o `overflow-hidden`
 * do provedor a cortava em vez de deixá-la rolar.
 */
export function PanelShellInset({
  className,
  ...props
}: React.ComponentProps<typeof SidebarInset>): React.JSX.Element {
  return (
    <SidebarInset
      data-slot="panel-shell-inset"
      id={MAIN_ID}
      tabIndex={-1}
      className={cn('min-h-0 min-w-0', className)}
      {...props}
    />
  )
}

type PanelShellContentProps = React.ComponentProps<'div'> & {
  /** O rodapé da área. Por padrão traz o crédito; `null` deixa o rodapé para a casca que o compõe. */
  readonly footer?: React.ReactNode
}

/**
 * A área que rola, com o crédito da Maiyu no fim por padrão (`frontend.md` §8). Um erro de query que escapa de
 * uma tela cai no `QueryBoundary` do kit e não no limite do router (`frontend.md` §5): o painel continua de
 * pé, "Tentar de novo" limpa o erro guardado no cache do Query antes de remontar, e trocar de tela sai do
 * erro sem clique (`resetKeys` com o caminho). No topo, o
 * `OfflineNotice` (DECISIONS.md #829): a faixa de "sem conexão", que só aparece sem rede.
 */
export function PanelShellContent({
  className,
  children,
  footer = (
    <MaiyuCredit className="mt-auto justify-center pt-4 text-supporting text-muted-foreground" />
  ),
  ...props
}: PanelShellContentProps): React.JSX.Element {
  const { profilePending, profileFieldLabels, profileTo } =
    usePanelShellContext('PanelShellContent')

  return (
    <div
      data-slot="panel-shell-content"
      className={cn(
        'flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-auto p-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] lg:p-6',
        className,
      )}
      {...props}
    >
      <OfflineNotice />
      <ProfileIncompleteNotice
        missing={profilePending}
        labels={profileFieldLabels}
        to={profileTo}
      />
      <QueryBoundary
        fallback={(retry) => <NotFoundPageServerError onRetry={retry} />}
      >
        {children}
      </QueryBoundary>
      {footer}
    </div>
  )
}
