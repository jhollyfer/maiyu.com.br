import * as React from 'react'

import { Alert, AlertDescription } from '#/components/ui/alert'
import { cn } from '#/lib/cn'
import type { Merge } from '@maiyu/shared'

type FormRootErrorProps = Readonly<
  Merge<
    Omit<React.ComponentProps<typeof Alert>, 'children' | 'variant'>,
    {
      /** `form.formState.errors.root?.message`: what `applyMutationError` wrote for the whole form. */
      message: string | undefined
    }
  >
>

/**
 * The form's error that belongs to no field: a 5xx, a refused permission (403), the rate limit (429),
 * a network failure, an unknown key from the backend. `applyMutationError` (`lib/form-errors.ts`)
 * writes it to `errors.root`, and nothing showed it: the button went back to normal and the user got
 * no sign that the request had failed (delivery audit, DECISIONS.md #851).
 *
 * It draws nothing without a message. With one it scrolls into view (the error is at the top of a
 * form that may be scrolled to the last field) and the `role="alert"` of the `Alert` announces it
 * (_doc-lib/ARIA live regions, https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/alert_role).
 * `FormShellContent` mounts it by itself; a form outside the shell (`PlainForm`) places it above
 * its submit button.
 */
export function FormRootError({
  message,
  className,
  ...props
}: FormRootErrorProps): React.JSX.Element | null {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (message) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [message])

  if (!message) return null

  return (
    <Alert
      ref={ref}
      variant="destructive"
      data-slot="form-root-error"
      className={cn('scroll-mt-20', className)}
      {...props}
    >
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}
