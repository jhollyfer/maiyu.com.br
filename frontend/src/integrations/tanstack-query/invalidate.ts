import { useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'

import { keyFamilies } from '#/hooks/tanstack-query/_query-keys'
import type { FamilyName } from '#/integrations/tanstack-query/query-key-factory'

/**
 * What a write can ask to invalidate: the **name** of a family of the project's `keyFamilies`
 * (`hooks/tanstack-query/_query-keys.ts`), as `'administrator.posts'`, never a key array. The screen
 * says which resource changed; the map says which families go stale with it (`dependents`), so
 * nobody has to remember on the screen that saving a post also drops the storefront
 * (`_standards/frontend.md` §2.3, `DECISIONS.md` #1090). Design of adacaibs (`FAMILIES` +
 * `DEPENDENTS`), on the kit's `KeyFamilies`.
 */
export type Resource = FamilyName<typeof keyFamilies>

/**
 * The single place that turns a named resource into `invalidateQueries` calls: the lint refuses
 * `invalidateQueries` with a raw key anywhere else (`eslint.config.js`, `RAW_INVALIDATION`).
 *
 * `run` only resolves when every refetch resolved, so a mutation's `onSuccess` that returns it keeps
 * `isPending` until the list is really new
 * (_doc-lib/tanstack-query.md#guides/invalidations-from-mutations,
 * https://raw.githubusercontent.com/tanstack/query/main/docs/framework/react/guides/invalidations-from-mutations.md).
 */
export class ResourceInvalidation {
  static async run(client: QueryClient, resource: Resource): Promise<void> {
    await Promise.all(
      keyFamilies
        .familiesOf(resource)
        .map((queryKey) => client.invalidateQueries({ queryKey })),
    )
  }
}

/**
 * The hook form of `ResourceInvalidation.run`, with the provider's `QueryClient`, which is the same
 * as the router context's (`setupRouterSsrQueryIntegration` in `router.tsx`): the cache is a single
 * one.
 */
export function useInvalidate(): (resource: Resource) => Promise<void> {
  const queryClient = useQueryClient()

  return (resource) => ResourceInvalidation.run(queryClient, resource)
}
