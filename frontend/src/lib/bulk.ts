/** How many items of a bulk action run at the same time. */
export const BULK_CONCURRENCY = 4

/** The result of a bulk action: how many passed and how many did not. */
export type BulkOutcome = {
  done: number
  failed: number
}

/**
 * Runs an action over several items and counts what passed.
 *
 * **A loop over the by-id endpoints, and not a bulk endpoint.** The API has
 * no `bulk-archive` or `bulk-delete`, and inventing one just for the selection bar
 * would be writing a new contract for a button. The cost is N requests, with N
 * bounded by `perPage` - at most 100.
 *
 * Each item settles on its own, not `Promise.all`: with `all` the first failure aborts the rest, and the
 * person would be left with half archived without knowing which half. Here all of them
 * finish and the count is exact.
 *
 * At most `concurrency` run at once (DECISIONS.md #897): one request per item fired together, with a
 * whole page selected, flooded the API and tripped its rate limit, and the "failures" were 429s. The
 * pool is lowcodejs's `settleInPool` (`lib/bulk.ts`).
 */
export async function runBulk<TItem>(
  items: ReadonlyArray<TItem>,
  action: (item: TItem) => Promise<unknown>,
  concurrency: number = BULK_CONCURRENCY,
): Promise<BulkOutcome> {
  let done = 0
  // One iterator shared by the lanes: each `next()` is synchronous, so each item goes to one lane.
  const pending = items.values()

  async function lane(): Promise<void> {
    for (const item of pending) {
      try {
        await action(item)
        done += 1
      } catch {
        // Counted below: a failed item does not stop the others.
      }
    }
  }

  const size = Math.max(1, Math.min(concurrency, items.length))
  await Promise.all(Array.from({ length: size }, () => lane()))

  return { done, failed: items.length - done }
}
