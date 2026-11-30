import type * as React from 'react'

import { cn } from '#/lib/cn'

/**
 * One record of a storefront listing: an article, an event, an episode, an album.
 *
 * Composed and not configured: each screen writes the parts it has, in the order they read.
 * There is no frame, shadow or border on the record itself - the listing separates records with a
 * rule, and hover only changes the title's color (to `primary`). `relative` is what lets the title's link
 * (`link-stretch`) cover the whole record; `has-focus-visible` moves the focus ring from the small
 * link to that area.
 */
export function Entry({
  className,
  ...props
}: Readonly<React.ComponentProps<'article'>>): React.JSX.Element {
  return (
    <article
      data-slot="entry"
      className={cn(
        'group relative has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring',
        className,
      )}
      {...props}
    />
  )
}

/** The image frame. The size comes from the caller (`aspect-3/2`, `size-24`). */
export function EntryMedia({
  className,
  ...props
}: Readonly<React.ComponentProps<'div'>>): React.JSX.Element {
  return (
    <div
      data-slot="entry-media"
      className={cn(
        'relative overflow-hidden bg-muted *:size-full *:object-cover',
        className,
      )}
      {...props}
    />
  )
}

/** The frame's content when the record has no image: the resource's icon. */
export function EntryMediaPlaceholder({
  className,
  ...props
}: Readonly<React.ComponentProps<'div'>>): React.JSX.Element {
  return (
    <div
      data-slot="entry-media-placeholder"
      className={cn(
        'flex items-center justify-center text-muted-foreground [&>svg]:size-8',
        className,
      )}
      {...props}
    />
  )
}

/** The date, the duration, the venue: what qualifies the record in one line. */
export function EntryMeta({
  className,
  ...props
}: Readonly<React.ComponentProps<'p'>>): React.JSX.Element {
  return (
    <p
      data-slot="entry-meta"
      className={cn(
        'flex flex-wrap items-center gap-x-3 text-supporting text-muted-foreground tabular-nums',
        className,
      )}
      {...props}
    />
  )
}

/**
 * The record's title. An `h3`, a level below the screen's `h1` and the section's `h2`: it is by
 * the headings that a screen reader jumps from record to record.
 */
export function EntryTitle({
  className,
  children,
  ...props
}: Readonly<React.ComponentProps<'h3'>>): React.JSX.Element {
  return (
    <h3
      data-slot="entry-title"
      className={cn(
        'text-lead leading-snug font-semibold text-balance text-foreground transition-colors duration-150 group-hover:text-primary motion-reduce:transition-none',
        className,
      )}
      {...props}
    >
      {children}
    </h3>
  )
}

/** The summary, kept to a readable measure. */
export function EntrySummary({
  className,
  ...props
}: Readonly<React.ComponentProps<'p'>>): React.JSX.Element {
  return (
    <p
      data-slot="entry-summary"
      className={cn(
        'line-clamp-3 max-w-prose leading-relaxed text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}
