import * as React from 'react'

import type { Merge } from '@maiyu/shared'

/** What a dialog opened from a menu item receives from `useMenuDialog`. */
export type MenuOpenedDialog<THandle> = Readonly<{
  handle: THandle
  /** The `finalFocus` of the popup: the menu button the item lived in. */
  finalFocus: () => HTMLElement | true
}>

export type MenuDialog<THandle> = Merge<
  MenuOpenedDialog<THandle>,
  {
    /** The menu item's `onClick`: remembers the menu button, then opens. */
    readonly open: () => void
  }
>

/**
 * Opens a Dialog, Sheet or AlertDialog from a menu item through its handle, with no trigger in the
 * tree, and sends keyboard focus back to the menu button on close.
 *
 * Opened without a trigger, Base UI has nothing to return focus to: the item that was clicked is
 * gone with the menu, and the focus fell on `<body>`. `open()` runs inside the item's `onClick`,
 * while the menu is still open, so the button of the open menu is still the one marked
 * `aria-haspopup="menu"` + `aria-expanded="true"`. A button that left the DOM meanwhile (the row
 * was removed) gives `true`, the Base UI default (`finalFocus` on the Popup,
 * _doc-lib/base-ui.md#react/components/dialog, https://base-ui.com/react/components/dialog.md,
 * "Custom focus management").
 *
 * `createHandle` is `createDialogHandle` (Dialog, Sheet) or `createConfirmHandle` (AlertDialog) of
 * `lib/dialog-handle.ts`; the handle lives in `useState`, never at module scope, so SSR requests
 * do not share one store. `RowActions` keeps its own trigger ref (it owns the button); this hook is
 * for the menu whose button the dialog does not own (account menu, card menu). From lowcodejs
 * (`hooks/use-menu-return-focus.ts`).
 */
export function useMenuDialog<
  THandle extends { open: (triggerId: null) => void },
>(createHandle: () => THandle): MenuDialog<THandle> {
  const [handle] = React.useState(createHandle)
  const returnRef = React.useRef<HTMLElement | null>(null)

  function open(): void {
    const trigger = document.querySelector(
      '[aria-haspopup="menu"][aria-expanded="true"]',
    )
    returnRef.current = null
    if (trigger instanceof HTMLElement) returnRef.current = trigger
    handle.open(null)
  }

  function finalFocus(): HTMLElement | true {
    const element = returnRef.current
    if (element && element.isConnected) return element
    return true
  }

  return { handle, open, finalFocus }
}
