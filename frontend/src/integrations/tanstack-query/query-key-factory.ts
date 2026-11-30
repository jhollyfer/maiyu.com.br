import type { QueryKey } from '@tanstack/react-query'

/**
 * The shape every resource key takes in the project's single factory
 * (`hooks/tanstack-query/_query-keys.ts`, `_standards/frontend.md` §2.1): `all` is the prefix that
 * invalidates the whole family at once, `lists()` every listing whatever its filters, `list(params)`
 * one listing, and `detail(id)` one record, never under the listing prefix
 * (_doc-lib/tanstack-query.md#guides/query-keys, https://raw.githubusercontent.com/tanstack/query/main/docs/framework/react/guides/query-keys.md).
 *
 * One shape for every resource is the point: a resource written by hand is where one of them gains
 * a key the neighbor's invalidation does not reach. `TParams` is what the listing reads: the panel's
 * `ListSearch` or a storefront slice.
 *
 * Usage: `const panelResource = resourceKeys<ListSearch>()`, then
 * `posts: panelResource('administrator', 'posts')`.
 */
export function resourceKeys<TParams>() {
  return <const TScope extends readonly [string, string]>(
    ...scope: TScope
  ) => ({
    all: scope,
    lists: () => [...scope, 'list'] as const,
    list: (params: TParams) => [...scope, 'list', params] as const,
    details: () => [...scope, 'detail'] as const,
    detail: (id: string) => [...scope, 'detail', id] as const,
  })
}

/**
 * The invalidation map of a project: the root of each key family by the name a screen asks for
 * (`families`), and who goes stale with whom (`dependents`). A mutation that does not invalidate
 * what changed is a defect (`_standards/frontend.md` §2.3), and the place that remembers the links is
 * this map, not the memory of whoever writes the screen.
 *
 * `families` holds no array of its own: each value is an `all` (or `lists()`) of the factory, which
 * stays the sole owner of the keys. `dependents` is a `Record` over every family, so a family added
 * without saying who depends on it does not compile.
 */
export class KeyFamilies<TResource extends string> {
  constructor(
    private readonly families: Readonly<Record<TResource, QueryKey>>,
    private readonly dependents: Readonly<
      Record<NoInfer<TResource>, ReadonlyArray<NoInfer<TResource>>>
    >,
  ) {}

  /** The resource's own family. */
  familyOf(resource: TResource): QueryKey {
    return this.families[resource]
  }

  /** The families that depend on the resource. */
  dependentsOf(resource: TResource): ReadonlyArray<QueryKey> {
    return this.dependents[resource].map(
      (dependent) => this.families[dependent],
    )
  }

  /**
   * The resource's family and its dependents'. Screens never call it: they name the resource
   * (`invalidate: 'administrator.posts'`) and `ResourceInvalidation` of `invalidate.ts` resolves it.
   */
  familiesOf(resource: TResource): ReadonlyArray<QueryKey> {
    return [this.familyOf(resource), ...this.dependentsOf(resource)]
  }
}

/**
 * The names a `KeyFamilies` instance knows: `FamilyName<typeof keyFamilies>` is the `Resource` a
 * write names (`invalidate.ts`), so a misspelled resource is a type error and not a silent no-op.
 *
 * A map with no family at all (a site without the `painel` block, whose `_query-keys.ts` is empty)
 * names nothing: the type is `never`, and a write that asks to invalidate does not compile there
 * until the family exists. It used to widen to `string`, and then any name compiled and
 * `dependentsOf` read a line the map does not have, a `TypeError` inside the mutation's `onSuccess`.
 * The kit's own code only passes the name along, and its tests name one through `TEST_RESOURCE`
 * (`invalidate.fixtures.ts`), so it compiles with `never` too.
 */
export type FamilyName<TFamilies> =
  TFamilies extends KeyFamilies<infer TResource> ? TResource : never
