import type * as React from 'react'

import { Skeleton } from '#/components/ui/skeleton'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

export type DataStateSkeletonVariant = 'list' | 'cards'

type DataStateSkeletonProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  readonly variant?: DataStateSkeletonVariant
  readonly rows?: number
}

/**
 * The loading frame of `DataState`: bars in the shape of a plain list or of a grid of cards, with the
 * wait announced once (`role="status"`, the same `kit_loading` as `TableSkeleton`). The bars are
 * `aria-hidden`, so the reader hears one sentence and not twenty empty blocks.
 */
export function DataStateSkeleton({
  variant = 'list',
  rows = 5,
  className,
  ...props
}: DataStateSkeletonProps): React.JSX.Element {
  return (
    <div
      data-slot="data-state-skeleton"
      data-variant={variant}
      aria-busy="true"
      className={className}
      {...props}
    >
      <span className="sr-only" role="status">
        {m.kit_loading()}
      </span>
      <div
        aria-hidden
        className={cn(
          variant === 'list' && 'flex flex-col gap-2',
          variant === 'cards' &&
            'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3',
        )}
      >
        {Array.from({ length: rows }, (_, row) => (
          <div
            key={row}
            className={cn(
              'rounded-lg border bg-card p-3',
              variant === 'list' && 'flex items-center gap-3',
              variant === 'cards' && 'flex flex-col gap-3',
            )}
          >
            {variant === 'list' && (
              <Skeleton className="size-9 shrink-0 rounded-full" />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/3 max-w-full" />
              <Skeleton className="h-3 w-1/2 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
