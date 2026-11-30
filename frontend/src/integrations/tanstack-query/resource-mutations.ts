import { useMutation } from '@tanstack/react-query'
import type { UseMutationResult } from '@tanstack/react-query'

import { request, send } from '#/integrations/tanstack-query/http'
import type {
  Api,
  HTTPError,
  MutationProps,
} from '#/integrations/tanstack-query/http'
import type { Resource } from '#/integrations/tanstack-query/invalidate'
import type { z } from '@maiyu/shared'

/**
 * One route of the resource, called with the Tuyau client and the hook's variables. A function and
 * not a path: the Tuyau client takes the **literal** pattern of the registry
 * (`api.put('/administrator/posts/:id', { params: { id }, body })`), so the path cannot be assembled
 * from the resource name at runtime, and the `params` are how the id reaches the URL
 * (`_standards/frontend.md` §3.3).
 */
export type ResourceCall<TVariables> = (
  api: Api,
  variables: TVariables,
) => PromiseLike<unknown>

/** A write that answers the record: the call and the `shared/` schema that converts the body. */
export type ResourceWrite<TResponse extends z.ZodType, TVariables> = Readonly<{
  response: TResponse
  call: ResourceCall<TVariables>
}>

/** The hook of one write, in the `MutationProps` shape every hook of `mutations/` has. */
export type ResourceMutationHook<TData, TVariables> = (
  options?: MutationProps<TData, TVariables>,
) => UseMutationResult<TData, HTTPError, TVariables>

/** What `ResourceMutations.crud` returns. */
export type ResourceCrud<
  TCreateResponse extends z.ZodType,
  TCreate,
  TUpdateResponse extends z.ZodType,
  TUpdate,
> = Readonly<{
  /** The name the screen passes to `invalidate` (`useResourceForm`, `writeFeedback`). */
  resource: Resource
  useCreate: ResourceMutationHook<z.output<TCreateResponse>, TCreate>
  useUpdate: ResourceMutationHook<z.output<TUpdateResponse>, TUpdate>
}>

/** What `ResourceMutations.trash` returns: the three hooks `useArchiveActions` takes. */
export type ResourceTrash = Readonly<{
  resource: Resource
  useArchive: ResourceMutationHook<void, string>
  useUnarchive: ResourceMutationHook<void, string>
  useDelete: ResourceMutationHook<void, string>
}>

/**
 * The hooks of a panel resource, written once (`_standards/frontend.md` §2.3, `DECISIONS.md` #1091):
 * every resource of every project had the same five `useMutation` by hand, and a hand-written one is
 * where the response stops being validated or the `onSuccess` gets wired inside the hook. Design of
 * adacaibs (`mutations/administrator.ts`, `resourceMutations`), with the resource named so the screen
 * invalidates by it.
 *
 * - **`crud`**: create (`POST` on the collection) and update (`PUT :id`, the `id` among the
 *   variables because it goes in the path), each with the `shared/` response schema the body is
 *   converted by (`request`, `http.ts`).
 * - **`trash`**: archive, restore and delete for good, by `id`, with no body (`send`). Apart from
 *   `crud` because a resource may have one without the other (the contacts a visitor sends have no
 *   create on the panel).
 *
 * Each hook holds the `mutationFn` and only that: `onSuccess`, `onError` and the invalidation are the
 * screen's (`useResourceForm`, `useArchiveActions`, `writeFeedback`), which receive the options by
 * spread (_doc-lib/tanstack-query.md#guides/mutations,
 * https://raw.githubusercontent.com/tanstack/query/main/docs/framework/react/guides/mutations.md).
 * An action outside the CRUD (publish, approve) stays a hook written by hand next to these.
 *
 * ```ts
 * export const posts = {
 *   ...ResourceMutations.crud('administrator.posts', {
 *     create: {
 *       response: AdministratorPostCreateResponse,
 *       call: (api, body: AdministratorPostCreatePayload) => api.post('/administrator/posts', { body }),
 *     },
 *     update: {
 *       response: AdministratorPostUpdateResponse,
 *       call: (api, { id, ...body }: Merge<AdministratorPostUpdatePayload, { id: string }>) =>
 *         api.put('/administrator/posts/:id', { params: { id }, body }),
 *     },
 *   }),
 *   ...ResourceMutations.trash('administrator.posts', { archive, unarchive, remove }),
 * }
 * ```
 */
export class ResourceMutations {
  static crud<
    TCreateResponse extends z.ZodType,
    TCreate,
    TUpdateResponse extends z.ZodType,
    TUpdate,
  >(
    resource: Resource,
    writes: Readonly<{
      create: ResourceWrite<TCreateResponse, TCreate>
      update: ResourceWrite<TUpdateResponse, TUpdate>
    }>,
  ): ResourceCrud<TCreateResponse, TCreate, TUpdateResponse, TUpdate> {
    return {
      resource,
      useCreate: ResourceMutations.write(writes.create),
      useUpdate: ResourceMutations.write(writes.update),
    }
  }

  static trash(
    resource: Resource,
    calls: Readonly<{
      archive: ResourceCall<string>
      unarchive: ResourceCall<string>
      remove: ResourceCall<string>
    }>,
  ): ResourceTrash {
    return {
      resource,
      useArchive: ResourceMutations.byId(calls.archive),
      useUnarchive: ResourceMutations.byId(calls.unarchive),
      useDelete: ResourceMutations.byId(calls.remove),
    }
  }

  private static write<TResponse extends z.ZodType, TVariables>({
    response,
    call,
  }: ResourceWrite<TResponse, TVariables>): ResourceMutationHook<
    z.output<TResponse>,
    TVariables
  > {
    return function useResourceWrite(options) {
      return useMutation<z.output<TResponse>, HTTPError, TVariables>({
        ...options,
        mutationFn: (variables) =>
          request(response, (api) => call(api, variables)),
      })
    }
  }

  private static byId(
    call: ResourceCall<string>,
  ): ResourceMutationHook<void, string> {
    return function useRecordMutation(options) {
      return useMutation<void, HTTPError, string>({
        ...options,
        mutationFn: (id) => send((api) => call(api, id)),
      })
    }
  }
}
