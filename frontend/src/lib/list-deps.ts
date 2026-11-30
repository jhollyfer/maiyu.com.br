import type { z } from '@maiyu/shared'

/**
 * The `loaderDeps` of a listing (`_standards/frontend.md` §2.1): only the keys of the listing's own
 * validator from `shared/`, never the whole search. `loaderDeps: ({ search }) => search` reloads the
 * route on every key the loader does not read (the `?open=<id>` of a sheet, a tab), and the deps are
 * the loader's cache key: "returns a serializable object of dependencies for use in your `loader`
 * function. When these deps change from navigation to navigation, it will cause the route to reload"
 * (_doc-lib/tanstack-router.md#guide/data-loading,
 * https://raw.githubusercontent.com/tanstack/router/main/docs/router/guide/data-loading.md).
 *
 * The schema does the picking: a `z.object` drops the keys it does not declare, and its output is the
 * listing's params as the API client takes them. The search reaching here already passed the same
 * fields in `validateSearch` (`listValidateSearch`), and the `Rule` fields parse their own output
 * again to the same value, so the deps are deterministic, as the page requires. The screen reads them
 * with `route.useLoaderDeps()`, never `useSearch()` raw, so the table and the loader build the same
 * key (lowcodejs `users/-components/table.tsx`: `page=1` dropped from the URL made two keys and two
 * reads).
 *
 * Only `import type` from `@maiyu/shared`: this file lands in the router chunk, as
 * `list-search.ts` does, and a value import there creates the chunk edge that comment explains.
 *
 * ```ts
 * loaderDeps: ({ search }) => ListDeps.of(AdministratorPostPaginateValidator, search),
 * loader: ({ context, deps }) => context.queryClient.query(postsQueryOptions(deps)),
 * ```
 */
export class ListDeps {
  static of<TSchema extends z.ZodObject>(
    schema: TSchema,
    search: Readonly<Record<string, unknown>>,
  ): z.output<TSchema> {
    return schema.parse(search)
  }
}
