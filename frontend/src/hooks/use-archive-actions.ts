import type {
  UseMutationOptions,
  UseMutationResult,
} from '@tanstack/react-query'

import type { HTTPError } from '#/integrations/tanstack-query/http'
import { useInvalidate } from '#/integrations/tanstack-query/invalidate'
import type { Resource } from '#/integrations/tanstack-query/invalidate'
import { notifyError } from '#/lib/form-errors'

/** A `mutations/` hook that receives the record's `id` and returns no body. */
export type RecordMutation = (
  options?: Omit<UseMutationOptions<void, HTTPError, string>, 'mutationFn'>,
) => UseMutationResult<void, HTTPError, string>

type UseArchiveActionsOptions = {
  readonly archive: RecordMutation
  readonly unarchive: RecordMutation
  readonly remove: RecordMutation
  /**
   * The resource, by name (`'administrator.albums'`): its family and its dependents' are
   * invalidated (`invalidate.ts`), the map of `_query-keys.ts` says which.
   */
  readonly resource: Resource
  /** The notice prefix: `'album'` becomes `album-archive` and `album-delete`. */
  readonly toastId: string
  /**
   * After deleting for good. The record's detail navigates to the listing: staying
   * on its screen would give a 404 on the next refetch.
   */
  readonly onRemoved?: () => void
}

/**
 * Archive, restore and delete for good, wired the same way on every screen: the row menu and the
 * detail of each archivable panel resource.
 *
 * Invalidation is by the resource **root**, and not by the current page:
 * archiving changes the count of every page and every slice. The error becomes a notice
 * and the record stays - `409 *_NOT_ARCHIVED` is the most likely refusal, and it is
 * no reason for the screen to make it vanish.
 *
 * Archive and restore share the same notice `id`: they are the same lever, and
 * two notices of it stacked only say the same thing twice.
 */
export function useArchiveActions({
  archive: useArchive,
  unarchive: useUnarchive,
  remove: useRemove,
  resource,
  toastId,
  onRemoved,
}: UseArchiveActionsOptions): {
  readonly archive: UseMutationResult<void, HTTPError, string>
  readonly unarchive: UseMutationResult<void, HTTPError, string>
  readonly remove: UseMutationResult<void, HTTPError, string>
} {
  const invalidateResource = useInvalidate()

  function invalidate(): Promise<void> {
    return invalidateResource(resource)
  }

  const archiveId = toastId.concat('-archive')

  const archive = useArchive({
    onError: (error) => notifyError(error, { id: archiveId }),
    onSuccess: invalidate,
  })
  const unarchive = useUnarchive({
    onError: (error) => notifyError(error, { id: archiveId }),
    onSuccess: invalidate,
  })
  const remove = useRemove({
    onError: (error) => notifyError(error, { id: toastId.concat('-delete') }),
    async onSuccess() {
      await invalidate()
      onRemoved?.()
    },
  })

  return { archive, unarchive, remove }
}
