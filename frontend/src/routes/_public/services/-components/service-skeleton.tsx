import type * as React from 'react'

import { Skeleton } from '#/components/ui/skeleton'

/**
 * The service page while the route resolves, in the shape of the final screen: the eyebrow, the
 * title, the lead, the button and the first block. It is the `pendingComponent` of `$slug.tsx`
 * (`frontend.md` §5, `DECISIONS.md` #808).
 */
export function ServiceSkeleton(): React.JSX.Element {
  return (
    <div data-slot="service-skeleton" aria-busy="true">
      <div className="mx-auto max-w-7xl px-4 pt-28 pb-16 md:px-8 md:pt-36">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-4 h-12 w-3/5 md:h-16" />
        <Skeleton className="mt-8 h-5 w-4/5" />
        <Skeleton className="mt-3 h-5 w-2/5" />
        <Skeleton className="mt-8 h-10 w-48" />
      </div>
      <div className="mx-auto grid max-w-7xl gap-6 border-t border-border px-4 py-16 md:px-8 lg:grid-cols-12">
        <Skeleton className="h-8 w-40 lg:col-span-4" />
        <div className="space-y-3 lg:col-span-8">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      </div>
    </div>
  )
}
