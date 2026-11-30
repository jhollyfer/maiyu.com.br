import type * as React from 'react'

import { AccountMenu } from '#/components/common/account-menu/account-menu'
import { TenantSwitcher } from '#/components/common/tenant-switcher/tenant-switcher'

import { usePanelShellContext } from './panel-shell-context'

/**
 * O menu de conta do painel: o `AccountMenu` comum, lendo a conta do contexto, mais a troca de
 * vínculo (com dois ou mais), que é de quem opera em tenants.
 */
export function PanelShellAccountMenu(): React.JSX.Element {
  const { account, profileTo } = usePanelShellContext('PanelShellAccountMenu')

  return (
    <AccountMenu account={account} profileTo={profileTo}>
      <TenantSwitcher />
    </AccountMenu>
  )
}
