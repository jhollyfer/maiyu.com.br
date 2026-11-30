import { useQueryClient } from '@tanstack/react-query'
import type { MutationKey, QueryKey } from '@tanstack/react-query'

import type { Paginated } from '@maiyu/shared'

/** What a write does to the rows of one page: a new array, never the one it received. */
export type ListRowsUpdate<TItem> = (rows: ReadonlyArray<TItem>) => Array<TItem>

/**
 * The page as it was before an optimistic write (`undefined` when it was not in the cache), and
 * when it was taken: a write of the same resource accepted after that moment is not in it.
 */
export type ListSnapshot<TItem> = {
  readonly page: Paginated<TItem> | undefined
  readonly takenAt: number
}

type UseListCacheOptions<TItem> = {
  /** The key of the page in view: `queryOptions(...).queryKey` of the listing the screen reads. */
  readonly queryKey: QueryKey
  /** The prefix of every listing of the resource: `queryKeys.<resource>.lists()`. */
  readonly listsKey: QueryKey
  /**
   * The `mutationKey` every mutation that writes through here carries. It is how the cache knows
   * another write of the same resource is still in flight (`isMutating`).
   */
  readonly mutationKey: MutationKey
  /** The record's identity, to find it in the other pages. */
  readonly getId: (item: TItem) => string
}

export type ListCache<TItem> = {
  /**
   * Writes the rows of the page in view, in the same entry the screen reads, after cancelling
   * an in-flight refetch of it: one that left before the write would land with the old rows.
   */
  readonly setRows: (update: ListRowsUpdate<TItem>) => Promise<void>
  /** The optimistic write of the doc: cancel, snapshot, write. Called in `onMutate`. */
  readonly applyOptimistic: (
    update: ListRowsUpdate<TItem>,
  ) => Promise<ListSnapshot<TItem>>
  /**
   * The refusal, in `onError`. The snapshot goes back only when this is the **only** write of the
   * resource in flight: with two, the first one's snapshot does not have the second's write, and
   * putting it back would erase an optimistic change the server may still accept. Then nothing is
   * restored here, and `settle` of the last one brings the server's truth. Alone but after another
   * write was **accepted** since the snapshot, the snapshot misses that write too: the listings are
   * invalidated instead, so the accepted change does not blink out until the refetch.
   */
  readonly rollback: (
    snapshot: ListSnapshot<TItem> | undefined,
  ) => Promise<void>
  /**
   * In `onSettled`: invalidates the listings only when no other write of the resource is in
   * flight, so a refetch does not land in the middle of the next optimistic change and undo it.
   */
  readonly settle: () => Promise<void>
  /**
   * The record the API returned after a save, written into **every** listing of the resource that
   * holds it (other pages, filters, the board), not only the page in view. A listing that does not
   * hold it, or an entry under the prefix that is not a page (`useInfiniteQuery`'s `{ pages }`),
   * stays as it is.
   */
  readonly replaceInAllLists: (item: TItem) => Promise<void>
}

/** A page of the listing: what this cache knows how to write. */
function isPage<TItem>(value: unknown): value is Paginated<TItem> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'data' in value &&
    Array.isArray(value.data)
  )
}

/**
 * The rows of a listing live in the Query cache, not in a `useState` copy of `data`
 * (`_standards/frontend.md` §2, §2.3): the board, the calendar and the reorderable list write
 * through here, and the screen gets them back through its own `data`.
 *
 * Every write is immutable (`{ ...old, data: update(old.data) }`) and an entry that is not a page
 * stays as it is: an empty one before the first fetch, an infinite one under the same prefix.
 * The three steps of the doc (cancel, snapshot, restore), with the restore and the invalidation
 * held while another mutation of the same `mutationKey` is in flight (`isMutating`), which is the
 * concurrent case the doc points to (_doc-lib/tanstack-query.md#guides/optimistic-updates,
 * https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates, "Concurrent
 * Optimistic Updates"; the linked TkDodo article: página oficial não conferida, host bloqueado;
 * _doc-lib/tanstack-query.md#guides/updates-from-mutation-responses,
 * https://tanstack.com/query/latest/docs/framework/react/guides/updates-from-mutation-responses).
 * Design of lowcodejs (`routes/_private/tables/$slug/-use-row-list-cache.ts`), without the table
 * domain.
 */
export function useListCache<TItem>({
  queryKey,
  listsKey,
  mutationKey,
  getId,
}: UseListCacheOptions<TItem>): ListCache<TItem> {
  const queryClient = useQueryClient()

  function write(update: ListRowsUpdate<TItem>): void {
    queryClient.setQueryData<unknown>(queryKey, (old: unknown) => {
      if (!isPage<TItem>(old)) return old
      return { ...old, data: update(old.data) }
    })
  }

  async function cancel(): Promise<void> {
    await queryClient.cancelQueries({ queryKey, exact: true })
  }

  // The mutation that calls `rollback`/`settle` is still pending in its own callbacks, so "alone"
  // is one, as in the doc's `isMutating() === 1`.
  function alone(): boolean {
    return queryClient.isMutating({ mutationKey }) <= 1
  }

  // A write of the resource the server accepted after `takenAt`, which the snapshot does not hold.
  function acceptedSince(takenAt: number): boolean {
    return queryClient
      .getMutationCache()
      .findAll({ mutationKey, status: 'success' })
      .some((mutation) => mutation.state.submittedAt >= takenAt)
  }

  function invalidate(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: listsKey })
  }

  return {
    async setRows(update) {
      await cancel()
      write(update)
    },
    async applyOptimistic(update) {
      await cancel()
      const snapshot = {
        page: queryClient.getQueryData<Paginated<TItem>>(queryKey),
        takenAt: Date.now(),
      }
      write(update)
      return snapshot
    },
    async rollback(snapshot) {
      if (!snapshot || !alone()) return
      if (acceptedSince(snapshot.takenAt)) {
        await invalidate()
        return
      }
      queryClient.setQueryData<Paginated<TItem>>(queryKey, snapshot.page)
    },
    async settle() {
      if (!alone()) return
      await invalidate()
    },
    async replaceInAllLists(item) {
      const id = getId(item)
      await queryClient.cancelQueries({ queryKey: listsKey })
      queryClient.setQueriesData<unknown>(
        { queryKey: listsKey },
        (old: unknown) => {
          if (!isPage<TItem>(old)) return old
          if (!old.data.some((row) => getId(row) === id)) return old
          return {
            ...old,
            data: old.data.map((row) => {
              if (getId(row) === id) return item
              return row
            }),
          }
        },
      )
    },
  }
}
