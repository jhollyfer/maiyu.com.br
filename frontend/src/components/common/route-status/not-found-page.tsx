import { Link } from '@tanstack/react-router'
import * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'
import type { Merge } from '@maiyu/shared'

type NotFoundPageProps = Readonly<
  Merge<
    Omit<React.ComponentProps<'div'>, 'code'>,
    {
      /**
       * The status code, small, above the title. `404` by default because that is what the
       * page was born for; the router's error boundary passes `500`, and without
       * this parameter it would announce "404" for a server failure.
       */
      code?: React.ReactNode
      /**
       * Destination of the default exit. `/` by default; a screen that knows a better
       * place (a missing store or city points to its city) passes it here. Ignored when
       * the screen brings its own `children`: there it passes `to` to
       * `NotFoundPageHomeButton` itself.
       */
      homeTo?: string
      /** Label of the default exit; `kit_back_home` by default. */
      homeLabel?: React.ReactNode
    }
  >
>

/**
 * The exit page: route not found, and also unhandled error.
 *
 * Without children, it writes the generic 404. A screen that knows **what** was not
 * found swaps the parts it wants and leaves the rest - the passport says the
 * code has ten characters, and that did not fit in a text prop without becoming
 * one more text prop for the other four.
 *
 * The default title used to be "Ops!". Besides being the cliche that the art direction bans
 * by name, it spent the screen's heaviest line saying nothing: whoever
 * lands here already knows something went wrong, and what they need to know is **what**.
 */
export function NotFoundPage({
  className,
  code = '404',
  homeTo = '/',
  homeLabel,
  children,
  ...props
}: NotFoundPageProps): React.JSX.Element {
  return (
    <div
      data-slot="not-found-page"
      className={cn(
        'container mx-auto flex min-h-stage-sm flex-col justify-center px-4 py-12',
        className,
      )}
      {...props}
    >
      <p
        data-slot="not-found-page-code"
        className="text-supporting tabular-nums text-muted-foreground"
      >
        {code}
      </p>
      {children ?? (
        <>
          <NotFoundPageTitle>{m.kit_not_found_title()}</NotFoundPageTitle>
          <NotFoundPageDescription>
            {m.kit_not_found_description()}
          </NotFoundPageDescription>
          <NotFoundPageActions>
            <NotFoundPageHomeButton to={homeTo}>
              {homeLabel ?? m.kit_back_home()}
            </NotFoundPageHomeButton>
          </NotFoundPageActions>
        </>
      )}
    </div>
  )
}

export function NotFoundPageTitle({
  className,
  children,
  ...props
}: React.ComponentProps<'h1'>): React.JSX.Element {
  return (
    <h1
      data-slot="not-found-page-title"
      className={cn('mt-2 text-display font-bold text-foreground', className)}
      {...props}
    >
      {children}
    </h1>
  )
}

export function NotFoundPageSubtitle({
  className,
  ...props
}: React.ComponentProps<'p'>): React.JSX.Element {
  return (
    <p
      data-slot="not-found-page-subtitle"
      className={cn(
        'mt-2 text-subtitle font-semibold text-foreground md:text-title',
        className,
      )}
      {...props}
    />
  )
}

export function NotFoundPageDescription({
  className,
  ...props
}: React.ComponentProps<'p'>): React.JSX.Element {
  return (
    <p
      data-slot="not-found-page-description"
      className={cn('mt-4 max-w-md text-muted-foreground', className)}
      {...props}
    />
  )
}

export function NotFoundPageActions({
  className,
  children,
  ...props
}: React.ComponentProps<'div'>): React.JSX.Element | null {
  if (!children) return null

  return (
    // `div` with `gap`, and not `ButtonGroup`: the group glues its direct children, and
    // these are independent exits - "voltar ao início" and "tentar de novo" do not
    // form a segmented control.
    <div
      data-slot="not-found-page-actions"
      className={cn('mt-8 flex flex-wrap items-center gap-2', className)}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * The default exit: back to the start.
 *
 * `to` stays a prop - it is a navigation destination, not markup - and as a `Link` the button
 * responds to open in a new tab, to middle click and to the context menu.
 */
export function NotFoundPageHomeButton({
  to = '/',
  children = m.kit_back_home(),
}: Readonly<{
  to?: string
  children?: React.ReactNode
}>): React.JSX.Element {
  return (
    // A link, not `Button` with `render`: Base UI's `Button` forces `role="button"` and erases
    // the link semantics (_doc-lib/shadcn.md#button, _doc-lib/base-ui.md#react/components/button).
    <Link
      to={to}
      data-slot="not-found-page-home-button"
      className={cn(
        buttonVariants({ size: 'lg' }),
        'w-fit px-5 text-supporting',
      )}
    >
      {children}
    </Link>
  )
}
