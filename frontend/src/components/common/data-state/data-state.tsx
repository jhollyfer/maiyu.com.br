import * as React from 'react'

import { LoadError } from '#/components/common/route-status/load-error'

import { DataStateSkeleton } from './data-state-skeleton'
import type { DataStateSkeletonVariant } from './data-state-skeleton'

/** What `DataState` reads from a query: the same four fields of `useQuery`, so it takes the result as is. */
type DataStateQuery = {
  readonly isPending: boolean
  readonly isError: boolean
  /** The refetch in flight: the retry button waits with a spinner instead of firing a second request. */
  readonly isFetching: boolean
  readonly refetch: () => unknown
}

type DataStateProps = {
  readonly query: DataStateQuery
  /** No rows to show. A prop and not a read of the data, because the screen knows what "empty" means. */
  readonly empty: boolean
  /** The empty state of the screen: an `EmptyState` with its `reason` (first use, filtered or success). */
  readonly emptyState: React.ReactNode
  /** The skeleton's shape: a plain `list` or `cards`; a screen with its own shape passes `skeleton`. */
  readonly variant?: DataStateSkeletonVariant
  readonly skeleton?: React.ReactNode
  /** The message under the error title; without it `LoadError` says "problem loading data". */
  readonly errorMessage?: string
  readonly children: React.ReactNode
}

/**
 * The data states of a list without pagination or of a screen of cards (`frontend.md` §10.1,
 * `DECISIONS.md` #829), the same three `ListShell` draws for a table: loading (skeleton), error with
 * "Tentar de novo" (the query's `refetch`) and empty. Only the order matters: pending first, then
 * error, then empty, then the data. A refetch after the first load keeps the data on screen
 * (`isPending` is only true while there is no data yet, _doc-lib/tanstack-query.md#guides/queries,
 * https://tanstack.com/query/latest/docs/framework/react/guides/queries), so a background refresh
 * never flashes the skeleton.
 *
 * Not for the table: that one has its own (`TableSkeleton`, `TableEmpty`). Not for the router's
 * `loader` either: its pending and error are the route's (`RoutePending`, `RouteError`).
 */
export function DataState({
  query,
  empty,
  emptyState,
  variant = 'list',
  skeleton,
  errorMessage,
  children,
}: DataStateProps): React.JSX.Element {
  if (query.isPending) {
    return (
      <React.Fragment>
        {skeleton ?? <DataStateSkeleton variant={variant} />}
      </React.Fragment>
    )
  }

  if (query.isError) {
    return (
      <LoadError
        message={errorMessage}
        retrying={query.isFetching}
        refetch={() => {
          void query.refetch()
        }}
      />
    )
  }

  if (empty) return <React.Fragment>{emptyState}</React.Fragment>

  return <React.Fragment>{children}</React.Fragment>
}
