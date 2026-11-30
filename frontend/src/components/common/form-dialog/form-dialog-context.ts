import * as React from 'react'

import { useRequiredContext } from '#/hooks/use-required-context'

/** What the form inside `FormDialog` needs from the dialog: how to close it after saving. */
export type FormDialogContextValue = Readonly<{
  /** Closes the dialog (Base UI `actionsRef.close()`); the form's `onSuccess` calls it. */
  close: () => void
}>

const FormDialogContext = React.createContext<FormDialogContextValue | null>(
  null,
)

export const FormDialogProvider = FormDialogContext.Provider

/** The dialog the form lives in, for the body and the parts inside `FormDialog`. */
export function useFormDialog(consumer: string): FormDialogContextValue {
  return useRequiredContext(FormDialogContext, consumer, 'FormDialog')
}
