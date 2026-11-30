import { notFound } from '@tanstack/react-router'
import * as React from 'react'

import { NotFoundPage } from '#/components/common/route-status/not-found-page'
import { homeOf } from '#/lib/areas'
import { m } from '#/paraglide/messages'

import { PanelShellContext } from './panel-shell-context'

/**
 * The "not found" of the panel: the same page as the site's, sized for the inside of the shell
 * (the sidebar and the header stay) and with the exit to the home of the account, not to the
 * storefront. It is the `notFoundComponent` of `routes/_private/layout.tsx` and of the wildcard of
 * each area (`panelNotFoundRoute`), so the record that `loadOrNotFound` did not find and the address
 * that does not exist look the same (`frontend.md` §1.1, §5).
 *
 * Reads the shell's context without demanding it: the gate also draws the `ConsumerShell`, where
 * there is no panel home, and there the exit is the start of the site.
 */
export function PanelShellNotFound(): React.JSX.Element {
  const shell = React.useContext(PanelShellContext)

  // `min-h-empty-state` and not the page's default: here the screen shares the height with the header.
  if (!shell) return <NotFoundPage className="min-h-empty-state" />

  return (
    <NotFoundPage
      className="min-h-empty-state"
      homeTo={homeOf(shell.account).to}
      homeLabel={m.kit_panel_not_found_home()}
    />
  )
}

/**
 * The options of the wildcard of a panel area, `routes/_private/<area>/$.tsx`:
 *
 * ```tsx
 * export const Route = createFileRoute('/_private/administrator/$')(panelNotFoundRoute)
 * ```
 *
 * Without it `/administrator/xyz` matches nothing inside the area and falls into the wildcard of
 * the site (`_public/$.tsx`), which answers with the storefront around a panel address. Here the
 * wildcard is the area's and throws `notFound()`: the SSR answers 404 and the screen appears inside
 * the shell. `beforeLoad` and not `loader`: there is nothing to fetch, and the guards of the parent
 * layouts already ran, so whoever is not signed in goes to the sign-in and does not learn what
 * exists in the panel (_doc-lib/tanstack-router.md#guide/not-found-errors,
 * https://raw.githubusercontent.com/TanStack/router/main/docs/router/guide/not-found-errors.md,
 * "Throwing your own `notFound` errors"; base: adacaibs `routes/_private/administrator/$.tsx`;
 * `DECISIONS.md` #1215).
 */
export const panelNotFoundRoute = {
  beforeLoad: (): never => {
    throw notFound()
  },
  notFoundComponent: PanelShellNotFound,
} as const
