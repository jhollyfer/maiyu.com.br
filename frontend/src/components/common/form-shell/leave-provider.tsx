import * as React from 'react'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

import { LeaveContext } from './leave-context'

/** One pending router navigation per root. Duplicate attempts stay put. */
export function LeaveProvider({
  children,
}: React.PropsWithChildren): React.JSX.Element {
  const pending = React.useRef<((block: boolean) => void) | null>(null)
  const [open, setOpen] = React.useState(false)
  const ask = React.useCallback(() => {
    if (pending.current) return Promise.resolve(true)
    return new Promise<boolean>((resolve) => {
      pending.current = resolve
      setOpen(true)
    })
  }, [])

  React.useEffect(
    () => () => {
      pending.current?.(true)
      pending.current = null
    },
    [],
  )

  function finish(block: boolean): void {
    pending.current?.(block)
    pending.current = null
    setOpen(false)
  }

  return (
    <LeaveContext value={ask}>
      {children}
      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          if (!next) finish(true)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {m.kit_form_shell_leave_guard_leave_without_saving_2()}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {m.kit_form_shell_leave_guard_changes_form_have_not_been()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {m.kit_form_shell_leave_guard_keep_editing()}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={() => finish(false)}
            >
              {m.kit_form_shell_leave_guard_leave_without_saving()}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </LeaveContext>
  )
}
