import { SignOutIcon } from '@phosphor-icons/react'
import * as React from 'react'

import { AccountMenuSignOutConfirm } from '#/components/common/account-menu/account-menu-sign-out-confirm'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#/components/ui/sidebar'
import { createConfirmHandle } from '#/lib/dialog-handle'
import { m } from '#/paraglide/messages'

/** A ação de saída para projetos que a mostram no rodapé da navegação. */
export function PanelShellSidebarSignOut(): React.JSX.Element {
  const [handle] = React.useState(createConfirmHandle)
  const label = m.kit_sign_out()

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            aria-label={label}
            tooltip={label}
            className="group-data-[collapsible=icon]:justify-center"
            onClick={() => handle.open(null)}
          >
            <SignOutIcon />
            <span>{label}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <AccountMenuSignOutConfirm handle={handle} />
    </>
  )
}
