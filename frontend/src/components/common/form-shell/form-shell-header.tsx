import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import {
  PageHeader,
  PageHeaderActions,
  PageHeaderBack,
  PageHeaderTitle,
} from '#/components/common/page-shell/page-header'
import { PageShellHeader } from '#/components/common/page-shell/page-shell'
import { SubmitButton } from '#/components/common/submit-button/submit-button'
import { buttonVariants } from '#/components/ui/button'
import { useBodyClass } from '#/hooks/use-body-class'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'
import type { Merge } from '@maiyu/shared'

import { useFormShellContext } from './form-shell-context'

/** The header that does not scroll: back, title and actions. */
export function FormShellHeader({
  children,
}: Readonly<{
  children: React.ReactNode
}>): React.JSX.Element {
  return (
    <PageShellHeader>
      {/* Same width and same center as the form: "Salvar" sits over the
          field, and not 1000px away from it on a wide screen. */}
      <PageHeader data-slot="form-shell-header" className="mx-auto max-w-form">
        {children}
      </PageHeader>
    </PageShellHeader>
  )
}

/** The back arrow. The destination comes from the context, not from a prop. */
export function FormShellBack(): React.JSX.Element {
  const { backTo, backParams } = useFormShellContext('FormShellBack')

  return (
    <PageHeaderBack
      data-slot="form-shell-back"
      to={backTo}
      params={backParams}
    />
  )
}

export function FormShellTitle(
  props: React.ComponentProps<typeof PageHeaderTitle>,
): React.JSX.Element {
  return <PageHeaderTitle data-slot="form-shell-title" {...props} />
}

/**
 * The room the fixed bar takes at the end of the document, written whole so Tailwind finds it. Not in the
 * panel (`panel-shell` scrolls inside itself, `h-svh`, and a padding on the body would make the page
 * scroll): there `FormShellContent` reserves the room below the last field.
 */
const BAR_RESERVE =
  'max-sm:not-has-[[data-slot=panel-shell]]:pb-[calc(5rem+env(safe-area-inset-bottom))]'

/**
 * The actions on the right. Usually `FormShellDiscard` + `FormShellSubmit`, but a
 * screen that needs one more button writes the button in here.
 */
export function FormShellActions({
  className,
  ...props
}: React.ComponentProps<typeof PageHeaderActions>): React.JSX.Element | null {
  useBodyClass(BAR_RESERVE)

  // On a phone the bar sits fixed at the foot, where the thumb is, and each button takes an
  // equal share; from `sm` up it is the right side of the header as before. The form
  // reserves the room below its last field (`FormShellContent`). `max-sm:w-full` is what makes
  // `inset-x-0` count: `ButtonGroup` is `w-fit`, and a fixed box with a width ignores
  // `left`/`right`, so the bar (border and background) stopped at the middle of the screen.
  // The bottom padding adds the safe area, so the buttons clear the home indicator.
  // The room it takes is reserved by whoever scrolls: the form below its last field when the panel scrolls
  // inside itself (`FormShellContent`), the end of the document everywhere else (`BAR_RESERVE` on the
  // body), so the footer after the form is never under the bar (`DECISIONS.md` #842).
  return (
    <PageHeaderActions
      data-slot="form-shell-actions"
      {...props}
      className={cn(
        'max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:w-full max-sm:z-sticky max-sm:mt-0 max-sm:flex-nowrap max-sm:border-t max-sm:bg-background max-sm:p-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:*:flex-1',
        className,
      )}
    />
  )
}

/**
 * The exit without saving.
 *
 * `Link` and not `onClick` with `navigate()`: discarding is navigation, and as a link
 * it responds to open in a new tab, to middle click and to the context menu.
 *
 * Without children it writes "Descartar", which is what every dashboard form says.
 */
export function FormShellDiscard({
  children = m.kit_discard(),
  className,
}: Readonly<{
  children?: React.ReactNode
  className?: string
}>): React.JSX.Element {
  const { backTo, backParams } = useFormShellContext('FormShellDiscard')

  return (
    <Link
      to={backTo}
      params={backParams}
      data-slot="form-shell-discard"
      className={cn(buttonVariants({ variant: 'outline' }), className)}
    >
      {children}
    </Link>
  )
}

// `SubmitButton`'s `children` is required; here it is optional, and
// `Merge` replaces the key instead of intersecting.
type FormShellSubmitProps = Readonly<
  Merge<
    Omit<React.ComponentProps<typeof SubmitButton>, 'children'>,
    { children?: React.ReactNode }
  >
>

/**
 * The button that saves.
 *
 * `form` and `isPending` come from the context: the screen declares them, in
 * `FormShell`, and repeating them here would give two sources of truth for the same
 * decision. Without children it writes "Salvar".
 */
export function FormShellSubmit({
  children = m.kit_save(),
  ...rest
}: FormShellSubmitProps): React.JSX.Element {
  const { formId, isPending } = useFormShellContext('FormShellSubmit')

  return (
    <SubmitButton
      data-slot="form-shell-submit"
      form={formId}
      isPending={isPending}
      {...rest}
    >
      {children}
    </SubmitButton>
  )
}
