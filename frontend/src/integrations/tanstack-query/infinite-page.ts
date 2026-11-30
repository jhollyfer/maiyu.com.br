import type { PaginationMeta } from '@maiyu/shared'

/**
 * The page cursor of an `infiniteQueryOptions` over the paginated envelope of `shared/`
 * (`{ meta, data }`, the Lucid paginator's `meta`), the same for every "carregar mais" of every
 * project (`_standards/frontend.md` §2.1; lowcodejs `queries/_shared.ts`, `nextPageOrUndefined`).
 *
 * `undefined` on the last page, never `null` or a page past the end: `hasNextPage` is `true` while
 * `getNextPageParam` returns anything other than `null` or `undefined`
 * (_doc-lib/tanstack-query.md#guides/infinite-queries,
 * https://raw.githubusercontent.com/tanstack/query/main/docs/framework/react/guides/infinite-queries.md).
 * The `queryFn` of an infinite query does not take the `signal` (same section of the régua): a page
 * in flight when the search changes finishes and stays in the cache.
 *
 * ```ts
 * infiniteQueryOptions({
 *   queryKey: queryKeys.administrator.posts.list(params),
 *   queryFn: ({ pageParam }) => request(...),
 *   initialPageParam: InfinitePage.FIRST,
 *   getNextPageParam: InfinitePage.nextOrUndefined,
 * })
 * ```
 */
export class InfinitePage {
  /** The first page of every listing (`page=1`, `Rule.pageFields()`). */
  static readonly FIRST = 1

  /** The next page, or `undefined` when the last one is loaded. An arrow, so it passes unbound. */
  static readonly nextOrUndefined = (lastPage: {
    readonly meta: Pick<PaginationMeta, 'currentPage' | 'lastPage'>
  }): number | undefined => {
    if (lastPage.meta.currentPage >= lastPage.meta.lastPage) return undefined

    return lastPage.meta.currentPage + 1
  }
}
