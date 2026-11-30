import { WifiSlashIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import { Alert, AlertDescription } from '#/components/ui/alert'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

import { useOfflineNoticeOnline } from './use-offline-notice-online'

/**
 * The global "you are offline" notice (`frontend.md` §10.1, `DECISIONS.md` #829): a quiet strip that
 * `PanelShell` and `AuthShell` show while the browser reports no connection, and that leaves when it
 * comes back. It floats at the top (`fixed`, on the toast layer) so the live region costs the layout
 * nothing, not even a flex gap, while there is no notice.
 *
 * The `role="status"` region is always in the DOM and only its content comes and goes: a live region
 * inserted already holding text is skipped by some screen readers, one that is filled afterwards is
 * announced (_doc-lib/ARIA live regions, https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role).
 * The `Alert` is only the frame, so its own `role="alert"` is dropped: being offline is news, not an
 * interruption.
 */
export function OfflineNotice({
  className,
  ...props
}: React.ComponentProps<'div'>): React.JSX.Element {
  const online = useOfflineNoticeOnline()

  return (
    <div
      data-slot="offline-notice"
      data-online={online}
      role="status"
      className={cn(
        'pointer-events-none fixed inset-x-4 top-2 z-toast mx-auto max-w-md',
        className,
      )}
      {...props}
    >
      {!online && (
        <Alert role="none" className="pointer-events-auto py-2 shadow-md">
          <WifiSlashIcon />
          <AlertDescription>{m.kit_offline_notice()}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}
