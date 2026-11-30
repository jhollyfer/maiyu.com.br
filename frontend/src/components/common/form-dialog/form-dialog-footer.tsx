import type * as React from 'react'

import { SubmitButton } from '#/components/common/submit-button/submit-button'
import { Button } from '#/components/ui/button'
import { DialogClose, DialogFooter } from '#/components/ui/dialog'
import { m } from '#/paraglide/messages'
import type { Merge } from '@maiyu/shared'

export type FormDialogFooterProps = Merge<
  React.ComponentProps<typeof DialogFooter>,
  {
    /** The mutation is in flight: the submit shows the spinner and locks; Cancelar never locks. */
    readonly isPending: boolean
    /** Locks only the submit (an invalid form that the screen chose to block). */
    readonly disabled?: boolean
    readonly submitTestId?: string
    /** The submit label ("Criar", "Salvar"). */
    readonly children: React.ReactNode
  }
>

/**
 * The footer inside the dialog's `<form>`: Cancelar (`DialogClose` as an outline button) and the
 * kit `SubmitButton` (`type="submit"`, locked while pending or while an upload is in flight).
 * Cancelar stays enabled while pending: closing does not cancel the request, and a stuck dialog is
 * worse than a late toast.
 */
export function FormDialogFooter({
  isPending,
  disabled,
  submitTestId,
  children,
  ...rest
}: FormDialogFooterProps): React.JSX.Element {
  return (
    <DialogFooter data-slot="form-dialog-footer" {...rest}>
      <DialogClose render={<Button type="button" variant="outline" />}>
        {m.kit_cancel()}
      </DialogClose>
      <SubmitButton
        isPending={isPending}
        disabled={disabled}
        data-testid={submitTestId}
      >
        {children}
      </SubmitButton>
    </DialogFooter>
  )
}
