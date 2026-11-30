import type * as React from 'react'

import {
  EmptyState,
  EmptyStateDescription,
  EmptyStateTitle,
} from '#/components/common/empty-state/empty-state'
import type { EmptyStateReason } from '#/components/common/empty-state/empty-state'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'
import type { Merge } from '@maiyu/shared'

/**
 * The public listing screen (the storefront's news, agenda, episodes, videos): a hero on top
 * (`list-page-hero.tsx`), the search under the title (`list-page-search.tsx`) and the records as a
 * list or a grid. The panel's listing is `ListShell`; this one has no table, no filter panel and no
 * selection. Composed and not configured: the parts come in as children, in the order they appear.
 */
export function ListPageSection({
  className,
  ...props
}: Readonly<React.ComponentProps<'section'>>): React.JSX.Element {
  return (
    <section
      data-slot="list-page-section"
      className={cn(
        'container mx-auto max-w-page px-4 py-12 md:py-16',
        className,
      )}
      {...props}
    />
  )
}

/**
 * Records one under the other, separated by a rule: the shape of what is read top to bottom and
 * compared by date.
 */
export function ListPageList({
  className,
  ...props
}: Readonly<React.ComponentProps<'ul'>>): React.JSX.Element {
  return (
    <ul
      data-slot="list-page-list"
      className={cn('divide-y divide-border border-y border-border', className)}
      {...props}
    />
  )
}

/** Records side by side, for the ones whose image carries the record (videos, albums). */
export function ListPageGrid({
  className,
  ...props
}: Readonly<React.ComponentProps<'ul'>>): React.JSX.Element {
  return (
    <ul
      data-slot="list-page-grid"
      className={cn(
        'grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2',
        className,
      )}
      {...props}
    />
  )
}

/** A record of the list or of the grid. */
export function ListPageItem(
  props: Readonly<React.ComponentProps<'li'>>,
): React.JSX.Element {
  return <li data-slot="list-page-item" {...props} />
}

type ListPageEmptyProps = Merge<
  React.ComponentProps<'div'>,
  {
    /**
     * The searched term. When present, the empty state talks about it: "nothing registered" on a
     * search with no results sends the person to look elsewhere for what perhaps exists written
     * another way.
     */
    readonly search?: string
    /** The real empty state's text, when no search is applied at all. */
    readonly children?: React.ReactNode
  }
>

/**
 * What appears in place of the records when there is nothing to show. Two empty states, for the
 * same reason as the panel's `TableEmpty`: the search's is about the term, the real one is about
 * the catalog. The URL's `search`, which the screen passes along, decides which.
 */
export function ListPageEmpty({
  search,
  className,
  children,
  ...props
}: ListPageEmptyProps): React.JSX.Element {
  let reason: EmptyStateReason = 'first-use'
  if (search) reason = 'filtered'

  return (
    <EmptyState
      reason={reason}
      data-slot="list-page-empty"
      className={cn('py-16', className)}
      {...props}
    >
      {search && (
        <>
          <EmptyStateTitle className="text-lead">
            {m.kit_list_page_empty_search_title({ search })}
          </EmptyStateTitle>
          <EmptyStateDescription className="text-supporting">
            {m.kit_list_page_empty_search_description()}
          </EmptyStateDescription>
        </>
      )}

      {!search && (
        <EmptyStateTitle className="text-lead">{children}</EmptyStateTitle>
      )}
    </EmptyState>
  )
}
