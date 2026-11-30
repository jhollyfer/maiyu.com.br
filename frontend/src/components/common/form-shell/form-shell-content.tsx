import type * as React from 'react'

import { FormRootError } from '#/components/common/form-root-error/form-root-error'
import { PageShellContent } from '#/components/common/page-shell/page-shell'
import { Card, CardContent } from '#/components/ui/card'
import { cn } from '#/lib/cn'
import type { Merge } from '@maiyu/shared'

import { useFormShellContext } from './form-shell-context'

type FormShellContentProps = Readonly<
  Merge<
    Omit<React.ComponentProps<'form'>, 'children'>,
    { children: React.ReactNode }
  >
>

/**
 * The scrolling content, and the real `<form>`.
 *
 * The `id` comes from the context because `Salvar` lives in the fixed header, outside this
 * tree, and it is through it that the click reaches the form.
 */
export function FormShellContent({
  children,
  className,
  ...props
}: FormShellContentProps): React.JSX.Element {
  const { formId, rootError } = useFormShellContext('FormShellContent')

  return (
    <PageShellContent>
      {/* `method="post"`: a click before hydration becomes a native submit, and GET
          would put the fields - password included - in the URL and in the history. */}
      {/* `max-w-form`: a text field stretched to 1200px makes the eye cross the
          whole screen to read a name. */}
      {/* eslint-disable-next-line no-restricted-syntax -- the registry has no form element: this and PlainForm (sign-in, profile) are the kit's two real <form> */}
      <form
        data-slot="form-shell-content"
        method="post"
        noValidate
        id={formId}
        className={cn(
          // `max-sm:in-data-[slot=panel-shell]:pb-[...]`: room for the fixed save bar
          // (`FormShellActions`) below the last field, where the panel scrolls inside itself. On a page that
          // scrolls the document the room is reserved on the body (`FormShellActions`), after the
          // footer; here it would be a blank gap between the last field and the footer.
          'mx-auto flex w-full max-w-form flex-col gap-4 max-sm:in-data-[slot=panel-shell]:pb-[calc(6rem+env(safe-area-inset-bottom))]',
          className,
        )}
        {...props}
      >
        <FormRootError message={rootError} />
        {children}
      </form>
    </PageShellContent>
  )
}

type FormShellCardProps = Readonly<
  Merge<
    Omit<React.ComponentProps<typeof CardContent>, 'children'>,
    { children: React.ReactNode }
  >
>

/**
 * A block of fields.
 *
 * `Card` + `CardContent` + the `gap-4` column that every dashboard form
 * wrote by hand. A separate piece and not embedded in `FormShellContent` because the
 * quantity varies: the testimonial screen has one, the news screen has three, and one that
 * needs its own layout uses none. A boolean escape prop would be
 * the same thing with a worse name.
 */
export function FormShellCard({
  className,
  children,
  ...props
}: FormShellCardProps): React.JSX.Element {
  return (
    <Card
      data-slot="form-shell-card"
      // A phone gets the fields on the page itself: a card inside the panel's container
      // is a box in a box and eats 32px of width.
      className="max-sm:bg-transparent max-sm:py-0 max-sm:ring-0"
    >
      <CardContent
        className={cn('flex flex-col gap-4 max-sm:px-0', className)}
        {...props}
      >
        {children}
      </CardContent>
    </Card>
  )
}
