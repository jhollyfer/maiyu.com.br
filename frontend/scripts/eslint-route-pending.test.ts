import { describe, expect, it } from 'vitest'

import { LintProbe } from './lint-probe'

/**
 * Every route that loads data declares the skeleton of its final screen (_standards/frontend.md §5,
 * DECISIONS.md #808): the rule lives in `eslint.config.js` (`ROUTE_PENDING`). This suite holds it to
 * where it applies (route files, not the lazy half, not `__root`) and what it reports.
 */
async function hits(
  code: string,
  path = 'src/routes/_private/posts/index.tsx',
) {
  const messages = await LintProbe.messages(code, path)

  return messages.filter(
    (each) => !each.startsWith('Colaborador') && !each.startsWith('Use await'),
  )
}

describe('ROUTE_PENDING: a loader needs a skeleton', () => {
  it('refuses a route with `loader` and no `pendingComponent`', async () => {
    const found = await hits(`
      export const Route = createFileRoute('/_private/posts/')({
        loader: ({ context }) => context.queryClient.query(postsQueryOptions()),
      })
    `)

    expect(found).toHaveLength(1)
    expect(found[0]).toMatch(/`loader` que busca dado sem `pendingComponent`/)
  })

  it('passes the route with its own skeleton', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/_private/posts/')({
          loader: () => load(),
          pendingComponent: () => <TableSkeleton headers={['A']} />,
        })
      `),
    ).toEqual([])
  })

  it('passes the layout that only hands the wait to the child (`component: Outlet`)', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/_private/area')({
          loader: () => load(),
          component: Outlet,
          pendingComponent: Outlet,
        })
      `),
    ).toEqual([])
  })

  it('refuses `pendingComponent: Outlet` on a layout whose component is not the `Outlet`', async () => {
    for (const extra of [
      '',
      "ssr: 'data-only',",
      'ssr: false,',
      'ssr: true,',
    ]) {
      const found = await hits(`
        export const Route = createFileRoute('/$city')({
          ${extra}
          loader: () => load(),
          pendingComponent: Outlet,
          component: RouteComponent,
        })
      `)

      expect(found).toHaveLength(1)
      expect(found[0]).toMatch(/não usa `pendingComponent: Outlet`/)
    }
  })

  it.each([
    [
      'an expression body',
      `loader: ({ context, params }) => CityGuard.require({ context, slug: params.city })`,
    ],
    [
      'a block with a single return',
      `loader: ({ context, params }) => { return CityGuard.require({ context, slug: params.city }) }`,
    ],
    [
      'a block with a single return await',
      `loader: async ({ context, params }) => { return await CityGuard.require({ context, slug: params.city }) }`,
    ],
  ])(
    'passes the `$city` layout when the loader is only CityGuard.require (%s)',
    async (_name, loader) => {
      expect(
        await hits(`
        export const Route = createFileRoute('/$city')({
          ${loader},
          component: RouteComponent,
        })
      `),
      ).toEqual([])
    },
  )

  it.each([
    [
      'a block that goes on to ensureQueryData',
      `loader: async ({ context, params }) => { const found = await CityGuard.require({ context, slug: params.city }); await context.queryClient.ensureQueryData(more()); return found }`,
    ],
    [
      'a chain after it',
      `loader: ({ context, params }) => CityGuard.require({ context, slug: params.city }).then((found) => context.queryClient.ensureQueryData(more(found)))`,
    ],
    [
      'two statements',
      `loader: async ({ context, params }) => { await context.queryClient.ensureQueryData(more()); return CityGuard.require({ context, slug: params.city }) }`,
    ],
  ])(
    'refuses a `$city` loader that does more than CityGuard.require (%s)',
    async (_name, loader) => {
      const found = await hits(`
      export const Route = createFileRoute('/$city')({
        ${loader},
        component: RouteComponent,
      })
    `)

      expect(found).toHaveLength(1)
      expect(found[0]).toMatch(/que busca dado/)
    },
  )

  it('refuses a listing loader that does not look at `cause`', async () => {
    const found = await hits(`
      export const Route = createFileRoute('/_private/posts/')({
        validateSearch,
        pendingComponent: () => <TableSkeleton />,
        loaderDeps: ({ search }) => ({ search }),
        loader: ({ context, deps }) => context.queryClient.query(postsQueryOptions(deps.search)),
      })
    `)

    expect(found).toHaveLength(1)
    expect(found[0]).toMatch(/Listagem com `loaderDeps`/)
  })

  it('passes a detail route whose loader uses `params` (the guard is for listings only)', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/_private/events/$id/')({
          validateSearch,
          pendingComponent: () => <TableSkeleton />,
          loaderDeps: ({ search }) => ({ search }),
          loader: ({ context, deps, params }) =>
            context.queryClient.query(registrationsQueryOptions(params.id, deps.search)),
        })
      `),
    ).toEqual([])
  })

  it('passes a detail loader that destructures `params` too', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/_private/events/$id/')({
          validateSearch,
          pendingComponent: () => <TableSkeleton />,
          loaderDeps: ({ search }) => ({ search }),
          loader: async ({ context, params: { id } }) => {
            await context.queryClient.query(eventQueryOptions(id))
          },
        })
      `),
    ).toEqual([])
  })

  it('passes the listing loader that stands down on `stay`', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/_private/posts/')({
          validateSearch,
          pendingComponent: () => <TableSkeleton />,
          loaderDeps: ({ search }) => ({ search }),
          loader: ({ context, deps, cause }) => {
            if (cause === 'stay') return undefined
            return context.queryClient.query(postsQueryOptions(deps.search))
          },
        })
      `),
    ).toEqual([])
  })

  it('passes a route with no loader (nothing to wait for)', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/_private/profile/')({
          staticData: { crumb: () => 'x' },
        })
      `),
    ).toEqual([])
  })

  it('does not take a nested `loader` key for the route one', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/x/')({
          head: () => ({ meta: [{ loader: 1 }] }),
        })
      `),
    ).toEqual([])
  })
})

describe('ROUTE_PENDING: only a loader that fetches', () => {
  it('passes a loader that only throws notFound() (the wildcard route)', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/$')({
          loader: () => {
            throw notFound()
          },
        })
      `),
    ).toEqual([])
  })

  it('passes a loader that only redirects', async () => {
    expect(
      await hits(`
        export const Route = createFileRoute('/old/')({
          loader: () => {
            throw redirect({ to: '/new' })
          },
        })
      `),
    ).toEqual([])
  })

  it.each([
    [
      'a query',
      `loader: ({ context }) => context.queryClient.query(postsQueryOptions())`,
    ],
    [
      'ensureQueryData',
      `loader: ({ context }) => context.queryClient.ensureQueryData(postsQueryOptions())`,
    ],
    [
      'Promise.all of queries',
      `loader: async ({ context }) => { await Promise.all([context.queryClient.query(a()), context.queryClient.query(b())]) }`,
    ],
    [
      'a helper (PostGuard.require)',
      `loader: ({ context, params }) => PostGuard.require({ context, slug: params.post })`,
    ],
    [
      'a fetch before a notFound',
      `loader: async () => { const row = await loadOrNotFound(get()); if (!row) throw notFound() }`,
    ],
  ])('refuses a loader that calls %s', async (_name, loader) => {
    const found = await hits(`
      export const Route = createFileRoute('/_private/posts/')({
        ${loader},
      })
    `)

    expect(found).toHaveLength(1)
    expect(found[0]).toMatch(/que busca dado/)
  })
})

describe('ROUTE_PENDING: the spinner is the root fallback', () => {
  it('refuses `pendingComponent: () => <RoutePending />` too', async () => {
    const found = await hits(`
      export const Route = createFileRoute('/_private')({
        pendingComponent: () => <RoutePending />,
      })
    `)

    expect(found).toHaveLength(1)
    expect(found[0]).toMatch(/fallback raiz do router/)
  })

  it('refuses `pendingComponent: RoutePending` in a route', async () => {
    const found = await hits(`
      export const Route = createFileRoute('/_private')({
        pendingComponent: RoutePending,
      })
    `)

    expect(found).toHaveLength(1)
    expect(found[0]).toMatch(/fallback raiz do router/)
  })

  it('refuses it in a route that also has a loader (one report, the spinner)', async () => {
    const found = await hits(`
      export const Route = createFileRoute('/_private/posts/')({
        loader: () => load(),
        pendingComponent: RoutePending,
      })
    `)

    expect(found).toHaveLength(1)
  })
})

describe('ROUTE_PENDING: where it applies', () => {
  const LOADER_WITHOUT_PENDING = `
    export const Route = createFileRoute('/_private/posts/')({
      loader: ({ context }) => context.queryClient.query(postsQueryOptions()),
    })
  `

  it.each([
    'src/routes/_private/posts/index.tsx',
    'src/routes/_private/layout.tsx',
    'src/routes/$city/layout.tsx',
  ])('charges %s', async (path) => {
    expect(await hits(LOADER_WITHOUT_PENDING, path)).toHaveLength(1)
  })

  it.each([
    'src/routes/_private/posts/index.lazy.tsx',
    'src/routes/__root.tsx',
    'src/components/common/route-status/route-pending.tsx',
  ])('does not charge %s', async (path) => {
    expect(await hits(LOADER_WITHOUT_PENDING, path)).toEqual([])
  })
})
