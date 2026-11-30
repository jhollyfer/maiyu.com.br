import type * as React from 'react'

import { cn } from '#/lib/cn'

/**
 * The top of a public listing or institutional screen: title, one line of context and, when the
 * screen searches, `ListPageSearch`. Left-aligned on the muted surface with a rule under it: the
 * first thing on the page is the title and nothing decorates it. The surface is a theme token
 * (`bg-muted`): the project's color comes from its `styles.css`, never from this file.
 */
export function ListPageHero({
  className,
  children,
  ...props
}: Readonly<React.ComponentProps<'section'>>): React.JSX.Element {
  return (
    <section
      data-slot="list-page-hero"
      className={cn(
        'border-b border-border bg-muted py-12 md:py-16',
        className,
      )}
      {...props}
    >
      <div className="container mx-auto max-w-page px-4">{children}</div>
    </section>
  )
}

/** The screen's title. It is the `h1` - there is one per page. */
export function ListPageHeroTitle({
  className,
  children,
  ...props
}: Readonly<React.ComponentProps<'h1'>>): React.JSX.Element {
  return (
    <h1
      data-slot="list-page-hero-title"
      className={cn(
        'max-w-column font-display text-display leading-display font-bold tracking-tight text-balance',
        className,
      )}
      {...props}
    >
      {children}
    </h1>
  )
}

/** The supporting line, in the measure of a paragraph. */
export function ListPageHeroSubtitle({
  className,
  ...props
}: Readonly<React.ComponentProps<'p'>>): React.JSX.Element {
  return (
    <p
      data-slot="list-page-hero-subtitle"
      className={cn(
        'mt-4 max-w-prose text-lead text-pretty text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}
