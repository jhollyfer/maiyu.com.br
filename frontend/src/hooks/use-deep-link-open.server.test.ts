import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  defaultParseSearch,
  defaultStringifySearch,
  isRedirect,
} from '@tanstack/react-router'
import { describe, expect, it } from 'vitest'

import { DeepLinkId } from './use-deep-link-open'

const IDS = ['665012345678901234567890', '12e4', '42.0', '42', 'a1', 'true']

/**
 * What the server load answers for `url`: the 307 target, or `null` when the URL is canonical. With a
 * `rewrite`, as the kit's `router.tsx` has one (the locale prefix), the load compares the public URL
 * as it came with the canonical one (`router-core` 1.171, `load-server`), so an identity rewrite
 * stands in for the locale one here.
 */
async function serverRedirect(url: string): Promise<string | null> {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: [url] }),
    isServer: true,
    rewrite: { input: ({ url }) => url, output: ({ url }) => url },
  })
  await router.load()
  // The server load keeps its answer on the router instead of throwing it (`router-core` 1.171,
  // `loadServerRoute`: `router._serverResult`); the Start handler turns a redirect into the 307.
  const result: unknown = Reflect.get(router, '_serverResult')
  if (typeof result !== 'object' || result === null) return null
  if (Reflect.get(result, 'type') !== 'redirect') return null
  const target: unknown = Reflect.get(result, 'redirect')
  if (!isRedirect(target)) return null
  return target.options.href ?? null
}

describe('DeepLinkId through the router (DECISIONS.md #994)', () => {
  it.each(IDS)(
    'href(%s) is already canonical: the round trip of the real parse/stringify keeps it',
    (id) => {
      const href = DeepLinkId.href('/orders', id)
      const search = href.slice('/orders'.length)
      expect(defaultStringifySearch(defaultParseSearch(search))).toBe(search)
      expect(DeepLinkId.read(search, 'rowId')).toBe(id)
    },
  )

  it.each(IDS)('the server load does not redirect href(%s)', async (id) => {
    expect(await serverRedirect(DeepLinkId.href('/', id))).toBeNull()
  })

  it.each([
    ['665012345678901234567890', '6.650123456789012e%2B23'],
    ['12e4', '120000'],
    ['42.0', '42'],
  ])(
    'a bare %s is what breaks: the server load redirects it to %s',
    async (id, damaged) => {
      expect(await serverRedirect(`/?rowId=${id}`)).toBe(`/?rowId=${damaged}`)
    },
  )

  it('a backend that writes encodeURIComponent(JSON.stringify(id)) is read back the same', () => {
    for (const id of IDS) {
      const search = `?rowId=${encodeURIComponent(JSON.stringify(id))}`
      const canonical = defaultStringifySearch(defaultParseSearch(search))
      expect(DeepLinkId.read(canonical, 'rowId')).toBe(id)
    }
  })
})
