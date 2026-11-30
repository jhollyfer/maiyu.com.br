import { CopySimpleIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import { DropdownMenuItem } from '#/components/ui/dropdown-menu'
import { copyText } from '#/lib/clipboard'
import { fireAndForget } from '#/lib/fire-and-forget'
import { m } from '#/paraglide/messages'

type CopyIdMenuItemProps = Readonly<{
  id: string
}>

/**
 * "Copiar ID" in a row's menu (`RowActions`).
 *
 * The id appears in no column - it is a uuid, it would take the width of two useful columns and
 * nobody reads it. But it is what opens the record by URL, what gets pasted into a support ticket
 * and what is taken to a database query, and without this the way was opening the detail and
 * copying from the address bar. One piece and not a `writeText` with a toast in every menu.
 *
 * The clipboard refuses outside a secure context or without permission: the failure is a toast,
 * never a rejected promise nobody sees.
 */
export function CopyIdMenuItem({ id }: CopyIdMenuItemProps): React.JSX.Element {
  const copy = fireAndForget(() =>
    copyText(id, {
      success: m.kit_copy_id_done(),
      failure: m.kit_copy_id_failed(),
      id: 'copy-id',
    }),
  )

  return (
    <DropdownMenuItem data-slot="copy-id-menu-item" onClick={copy}>
      <CopySimpleIcon />
      {m.kit_copy_id()}
    </DropdownMenuItem>
  )
}
