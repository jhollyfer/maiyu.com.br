import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Without `globals`, Testing Library does not clean the DOM between tests by itself: a render
// would leak into the next test. Here once for every file, instead of an `afterEach` each file
// can forget (_doc-lib/testing-library-react.md, setup; DECISIONS.md #350).
afterEach(cleanup)

// jsdom does not lay anything out and ships no `scrollIntoView`: `FormRootError` calls it when the
// message appears. A no-op, for the files that do not care where the element ends up; the ones that
// do (global-search) replace it with their own spy.
// (the suites in the `node` environment have no `Element` at all)
if (
  typeof Element !== 'undefined' &&
  typeof Element.prototype.scrollIntoView !== 'function'
) {
  Element.prototype.scrollIntoView = () => undefined
}

/**
 * The test `createIsomorphicFn`. In the app the Start plugin rewrites each call at build time: the
 * browser bundle keeps `.client()` and the server one `.server()`. Vitest runs without that plugin
 * (`vitest.config.ts`), and the library stub (`@tanstack/start-fn-stubs`) always runs `.server()` when
 * there is one, so a jsdom test exercised the server branch (the inbound cookie, `getRequestHeader`)
 * and never the browser one. Here the branch is chosen at call time by the file's environment, the
 * same cut the plugin makes at build time: `window` present is the browser, absent is the server
 * (`_standards/frontend.md` §11.1; lowcodejs `src/test/isomorphic-fn.setup.ts`;
 * _doc-lib/tanstack-start.md#guide/environment-functions,
 * https://raw.githubusercontent.com/TanStack/router/main/docs/start/framework/react/guide/environment-functions.md).
 */
type Implementation = (...args: Array<unknown>) => unknown

type IsomorphicFn = Implementation & {
  readonly client: (implementation: Implementation) => IsomorphicFn
  readonly server: (implementation: Implementation) => IsomorphicFn
}

class IsomorphicStub {
  static create(): IsomorphicFn {
    let onClient: Implementation | undefined
    let onServer: Implementation | undefined

    const run: Implementation = (...args) => {
      if ('window' in globalThis) return onClient?.(...args)

      return onServer?.(...args)
    }

    const fn: IsomorphicFn = Object.assign(run, {
      client(implementation: Implementation): IsomorphicFn {
        onClient = implementation
        return fn
      },
      server(implementation: Implementation): IsomorphicFn {
        onServer = implementation
        return fn
      },
    })

    return fn
  }
}

vi.mock('@tanstack/react-start', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createIsomorphicFn: () => IsomorphicStub.create(),
}))
