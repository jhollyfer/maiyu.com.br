import type { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import * as React from 'react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog'
import type { DialogHandle } from '#/lib/dialog-handle'
import type { Merge } from '@maiyu/shared'

import { FormDialogProvider } from './form-dialog-context'

type FormDialogBaseProps = Merge<
  React.ComponentProps<typeof DialogTrigger>,
  {
    readonly title: React.ReactNode
    readonly description: React.ReactNode
    /** Where focus goes on close. Without it, Base UI's default: the trigger. */
    readonly finalFocus?: DialogPrimitive.Popup.Props['finalFocus']
    readonly testId?: string
    /**
     * The form, in its own component: Base UI only mounts the content while open, so the form
     * (`useMutationForm`) is born on open with the defaults and is discarded on close. Its `<form>`
     * ends with `FormDialogFooter`, and its `onSuccess` calls `useFormDialog().close`.
     */
    readonly children: React.ReactNode
  }
>

/**
 * Who opens it, as a union the compiler holds: either the dialog **is** the trigger, and then the
 * `render` that draws the button (its name) is required, or it opens through `handle` (a menu item,
 * a row, a shortcut: `handle.open(null)`), and then `render` is optional. Without both there would be
 * an empty `DialogTrigger`, a focus stop with no name. From a menu item,
 * `useMenuDialog(createDialogHandle)` gives the handle and the `finalFocus`.
 */
export type FormDialogProps =
  | Merge<
      FormDialogBaseProps,
      {
        readonly handle?: undefined
        readonly render: NonNullable<FormDialogBaseProps['render']>
      }
    >
  | Merge<FormDialogBaseProps, { readonly handle: DialogHandle }>

/**
 * A dialog that holds a short form: create a record, rename, a score.
 *
 * The component **is** the trigger (`frontend.md` §6.2, "trigger-forward"): the screen writes
 * `<FormDialog render={<Button>Nova pasta</Button>} title=… description=…><NewFolderForm /></FormDialog>`.
 * The header always has title and description; the footer (`FormDialogFooter`) is Cancelar and a
 * `type="submit"` inside the `<form>`, so Enter on a field submits and the resolver validates
 * before the mutation. Closing after saving is `useFormDialog('…').close()`, the Root's
 * `actionsRef` (_doc-lib/base-ui.md#react/components/dialog, https://base-ui.com/react/components/dialog.md,
 * Root `actionsRef`: "`close`: Closes the dialog imperatively when called"), not a click on a hidden
 * button. The form screen (`FormShell`) is a page with a back link and does not fit here; the
 * mutation side is the same `useMutationForm`. From lowcodejs
 * (`routes/_private/workspaces/-components/workspace-dialog.tsx`).
 */
export function FormDialog({
  ref,
  title,
  description,
  handle,
  finalFocus,
  testId,
  children,
  ...rest
}: FormDialogProps): React.JSX.Element {
  const actionsRef = React.useRef<DialogPrimitive.Root.Actions | null>(null)
  // A handle without `render` is opened from outside: no button in the tree.
  const trigger = handle === undefined || rest.render !== undefined

  function close(): void {
    actionsRef.current?.close()
  }

  return (
    <Dialog handle={handle} actionsRef={actionsRef}>
      {trigger && <DialogTrigger {...rest} ref={ref} />}
      <DialogContent data-testid={testId} finalFocus={finalFocus}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <FormDialogProvider value={{ close }}>{children}</FormDialogProvider>
      </DialogContent>
    </Dialog>
  )
}
