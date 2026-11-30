import {
  CaretDownIcon,
  SignOutIcon,
  UserCircleIcon,
} from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import * as React from 'react'

import { Avatar, AvatarFallback, AvatarImage } from '#/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { useMenuDialog } from '#/hooks/use-menu-dialog'
import { AccountName } from '#/lib/account-name'
import { createConfirmHandle } from '#/lib/dialog-handle'
import { m } from '#/paraglide/messages'
import type { AccountProfileShowResponse } from '@maiyu/shared'

import { AccountMenuSignOutConfirm } from './account-menu-sign-out-confirm'

type AccountMenuProps = Readonly<{
  /** A conta da sessão: o `context.account` do `_private`. */
  account: AccountProfileShowResponse
  /** A rota do perfil da conta, do projeto. */
  profileTo: NonNullable<LinkProps['to']>
  /** Itens a mais entre o perfil e o "Sair": o painel põe a troca de vínculo (`TenantSwitcher`). */
  children?: React.ReactNode
}>

/**
 * O menu da conta, o mesmo no painel (`PanelShell`) e na área do cliente (`ConsumerShell`): quem é, o
 * perfil, os `children` do chamador e sair. A foto vem da API já com a URL assinada; sem ela, as
 * iniciais. Tema e idioma ficam no cabeçalho, que cabe os dois botões em 360 px (o `LocaleSwitcher`
 * compacto existe para isto). Peça única para o comprador e para a equipe não terem dois menus.
 */
export function AccountMenu({
  account,
  profileTo,
  children,
}: AccountMenuProps): React.JSX.Element {
  // Aberta pelo item, sem gatilho: ao fechar, o foco volta ao botão da conta (`useMenuDialog`).
  const signOut = useMenuDialog(createConfirmHandle)

  return (
    <React.Fragment>
      <DropdownMenu>
        <DropdownMenuTrigger
          data-slot="account-menu"
          className="flex items-center gap-2 rounded-lg py-1 pr-2 pl-1 transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-muted motion-reduce:transition-none"
        >
          <Avatar className="size-8">
            {account.avatar && <AvatarImage src={account.avatar.url} alt="" />}
            <AvatarFallback
              aria-hidden="true"
              className="bg-primary text-caption font-semibold text-primary-foreground"
            >
              {AccountName.initials(account.name)}
            </AvatarFallback>
          </Avatar>
          {/* O nome acessível contém o visível (WCAG 2.5.3). */}
          <span className="sr-only">{m.kit_panel_account_label()}</span>
          <span className="sr-only text-supporting leading-none font-semibold lg:not-sr-only">
            {account.name}
          </span>
          <CaretDownIcon
            aria-hidden="true"
            className="size-3 text-muted-foreground"
          />
        </DropdownMenuTrigger>

        <DropdownMenuContent className="w-60" align="end">
          {/* O grupo é exigido pelo `GroupLabel` do Base UI: sem ele, abrir o menu lança. */}
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex flex-col gap-0.5">
              <span className="truncate font-medium">{account.name}</span>
              <span className="truncate text-caption font-normal text-muted-foreground">
                {account.email ?? account.phone}
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            render={
              <Link to={profileTo}>
                <UserCircleIcon />
                {m.kit_panel_my_profile()}
              </Link>
            }
          />
          <DropdownMenuSeparator />
          {children}
          <DropdownMenuItem onClick={signOut.open}>
            <SignOutIcon />
            {m.kit_sign_out()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Irmã do menu, não filha do conteúdo: o conteúdo desmonta ao fechar e levaria a confirmação. */}
      <AccountMenuSignOutConfirm
        handle={signOut.handle}
        finalFocus={signOut.finalFocus}
      />
    </React.Fragment>
  )
}
