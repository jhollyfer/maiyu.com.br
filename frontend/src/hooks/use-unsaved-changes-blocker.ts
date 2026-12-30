import { useBlocker } from '@tanstack/react-router'
import { useContext } from 'react'

import { LeaveContext } from '#/components/common/form-shell/leave-context'

/**
 * Router navigation waits for the alert dialog. Reload and tab close still
 * require the browser's beforeunload protection.
 * _doc-lib/tanstack-router.md#guide/navigation-blocking.
 */
export function useUnsavedChangesBlocker(isDirty: boolean): void {
  const ask = useContext(LeaveContext)
  useBlocker({
    shouldBlockFn: () => isDirty && ask(),
    enableBeforeUnload: isDirty,
  })
}
