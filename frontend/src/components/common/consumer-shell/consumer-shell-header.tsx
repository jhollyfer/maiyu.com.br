import type { LinkProps } from '@tanstack/react-router'
import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import { AccountMenu } from '#/components/common/account-menu/account-menu'
import { BrandMark } from '#/components/common/brand-mark/brand-mark'
import { LocaleSwitcher } from '#/components/common/locale-switcher/locale-switcher'
import { ThemeToggle } from '#/components/common/theme/theme-toggle'
import { buttonVariants } from '#/components/ui/button'
import { useHomeAccount } from '#/hooks/use-home-account'
import { homeOf } from '#/lib/areas'
import { cn } from '#/lib/cn'
import type { PanelMenuItem } from '#/lib/panel-menu'
import { m } from '#/paraglide/messages'
import type { AccountProfileShowResponse } from '@maiyu/shared'

type ConsumerShellHeaderProps = Readonly<{
  account: AccountProfileShowResponse
  /** Os itens já filtrados pela conta (`ConsumerMenu.visible`): o cabeçalho só os desenha. */
  menu: ReadonlyArray<PanelMenuItem>
  profileTo: NonNullable<LinkProps['to']>
}>

/**
 * O cabeçalho da área do cliente: a marca, que leva à casa da conta (`homeOf`), à direita o idioma, o
 * tema e o menu de conta, e abaixo a navegação do cliente. A navegação é uma segunda linha e não vai
 * ao lado da marca: em 360 px marca, três botões e os itens não cabem numa linha, e uma linha que rola
 * na horizontal mantém todo item a um toque, no lugar de uma gaveta. Sem item, a linha não existe.
 */
export function ConsumerShellHeader({
  account,
  menu,
  profileTo,
}: ConsumerShellHeaderProps): React.JSX.Element {
  const home = useHomeAccount(account)

  return (
    <header
      data-slot="consumer-shell-header"
      className="border-b bg-background"
    >
      <div className="mx-auto flex h-14 w-full max-w-column items-center justify-between gap-2 px-4">
        <Link
          {...homeOf(home)}
          className="flex items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <BrandMark />
        </Link>
        <div className="flex shrink-0 items-center gap-1 md:gap-2">
          <LocaleSwitcher compact />
          <ThemeToggle />
          <AccountMenu account={account} profileTo={profileTo} />
        </div>
      </div>
      {menu.length > 0 && (
        <nav
          aria-label={m.kit_consumer_nav_label()}
          className="mx-auto w-full max-w-column overflow-x-auto px-3 pb-2"
        >
          <ul className="flex w-max min-w-full gap-1">
            {menu.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className={cn(
                    buttonVariants({ variant: 'ghost' }),
                    'aria-[current=page]:bg-muted aria-[current=page]:text-foreground',
                  )}
                >
                  <item.icon aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )
}
