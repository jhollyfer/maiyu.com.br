import { QueryClient, environmentManager } from '@tanstack/react-query'
import { createIsomorphicFn } from '@tanstack/react-start'

import { HTTPError } from './http'

/** How many times a query that failed because of server or network is retried. */
const MAX_QUERY_RETRIES = 3

/**
 * The queries' default `retry`: retries 5xx and network failure, and never 4xx; on the SSR server,
 * never.
 *
 * 401, 403, 404 and 422 do not change their answer on the third attempt - they only delay
 * the error message on screen. The `instanceof` stays even with
 * `Register.defaultError` declared in `register.d.ts`: that is a compile-time
 * promise, and a throw that does not come from `request` (a bug, a `TypeError`)
 * arrives anyway.
 *
 * The server branch restores the library default this predicate overrides: "On the server,
 * retries default to `0` to make server rendering as fast as possible"
 * (_doc-lib/tanstack-query.md#guides/query-retries,
 * https://raw.githubusercontent.com/tanstack/query/main/docs/framework/react/guides/query-retries.md).
 * Without it, an API answering 5xx held the SSR HTML through three attempts with backoff
 * (1 s, 2 s, 4 s) before the error page went out; the browser retries on hydration (lowcodejs).
 * `environmentManager.isServer` is the same check the library uses for that default
 * (`retryer.js`), and the third argument exists for the test.
 *
 * The one home of the rule: `lib/query-retry.ts` was a second copy and left the kit
 * (`DECISIONS.md` #895).
 */
export function shouldRetryQuery(
  failures: number,
  error: unknown,
  onServer: boolean = environmentManager.isServer(),
): boolean {
  if (onServer) return false
  if (error instanceof HTTPError && !error.isServerError) return false

  return failures < MAX_QUERY_RETRIES
}

/** The router context: the `QueryClient` of this request. */
export type QueryContext = { readonly queryClient: QueryClient }

/**
 * The settings of every `QueryClient` of the app, on the server and in the browser.
 */
class QueryClients {
  static create(): QueryClient {
    return new QueryClient({
      defaultOptions: {
        queries: {
          // With the default `0` all data that came ready from the server is born stale and
          // is redone as soon as the page hydrates - the first load pays for the
          // request twice. One minute is short enough not to hold obsolete
          // data and long enough to cover hydration.
          //
          // Whoever needs another value declares its own: `accountQueryOptions` uses
          // five minutes.
          //
          // **The cap is not arbitrary: it is the backend's `URL_TTL`**, today fifteen
          // minutes (`config/drive.ts`). The response carries a signed `url`, and the
          // cache keeps it along - a `staleTime` above that deadline serves an image
          // with an expired URL, and the failure shows up as a broken image, with no error.
          staleTime: 60 * 1000,
          retry: shouldRetryQuery,
        },
        mutations: {
          // The default (`'online'`) does not fire a mutation without a connection: it stays `paused`
          // and runs by itself when the network comes back, minutes later, long after the person
          // gave up and went elsewhere - a silent late write (delivery audit: courier "entreguei"
          // and applications sent offline went out on their own). `'always'` runs it at once, so
          // offline it fails right away as `NETWORK_ERROR`, and the form shows the message
          // (`FormRootError`, `notifyError`) next to the `OfflineNotice` strip. Queries keep the
          // default: pausing a read until the connection returns is what they want
          // (_doc-lib/tanstack-query.md#guides/network-mode,
          // https://tanstack.com/query/latest/docs/framework/react/guides/network-mode: "Network Mode:
          // always", and the setting is per mutation or via the mutation defaults; DECISIONS.md #851).
          networkMode: 'always',
        },
      },
    })
  }
}

/**
 * The browser's client: one per tab, created on the first `getRouter` and kept when the router is
 * created again (a hot reload, a second `getRouter`), so the cache the sidebar reads is the one the
 * `beforeLoad` filled. "The browser then keeps the client attached to its router during navigation"
 * (_doc-lib/tanstack-start.md#guide/tanstack-query,
 * https://raw.githubusercontent.com/TanStack/router/main/docs/start/framework/react/guide/tanstack-query.md).
 * A tab has one session; signing out empties it (`queryClient.clear()` in `mutations/account.ts`).
 */
let browserClient: QueryClient | undefined

/**
 * The `QueryClient` that goes into the router context.
 *
 * This file does **not** provide anything - whoever mounts the `QueryClientProvider` is
 * `src/router.tsx`'s `setupRouterSsrQueryIntegration`, which wraps the router's own
 * `Wrap`. Adding a provider by hand here would create a second
 * client, that is two caches, and the sidebar's `useQuery` would read what the
 * `beforeLoad` did not fill.
 *
 * Isomorphic (`_standards/frontend.md` §3.1): **one `QueryClient` per call on the server**, never a
 * module singleton - there the module is shared by every visitor, and a module cache would hand one
 * user's `/account` rendered to the next ("Create the client inside `getRouter`, not at module
 * scope", same page) -, and **one memoized client in the browser**. `getContext` runs inside
 * `getRouter`, which Start calls on every request. The Start compiler keeps only the branch of each
 * bundle (_doc-lib/tanstack-start.md#guide/environment-functions,
 * https://raw.githubusercontent.com/tanstack/router/main/docs/start/framework/react/guide/environment-functions.md);
 * in Vitest the branch follows the test file's environment (`vitest.setup.ts`). Design of lowcodejs
 * (`integrations/tanstack-query/query-context.ts`).
 */
export const getContext = createIsomorphicFn()
  .server((): QueryContext => ({ queryClient: QueryClients.create() }))
  .client((): QueryContext => {
    browserClient ??= QueryClients.create()

    return { queryClient: browserClient }
  })
