import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import HTTPException from '#exceptions/http.exception'

/** What the guard reads of a route: its middleware chain. */
type RouteChain = Pick<NonNullable<HttpContext['route']>, 'middleware'>

/**
 * Deny by default, at runtime (`_standards/backend.md` §4.10, "Negar por padrão no router";
 * DECISIONS.md #1112): a route only goes on when its chain names who decides the entrance. The
 * route that forgot it answers 401 `AUTHENTICATION_REQUIRED` to everyone, a signed-in account
 * included, so the first request of its first test already fails. `authz:check` reads the same
 * chain in `openapi.json`; this is the guard for the route the static check did not see (one
 * outside the document, or a baseline rewritten without reading). The pair of the Fastify kit's
 * `SessionRequiredMiddleware` (DECISIONS.md #971).
 *
 * The decision reads only the names on the matched route, never the session: in this kit the
 * global `silent-auth` fills the session on every route, so "has a session" would let any
 * signed-in account, of any role, into the route that forgot `auth()`. With nothing to read from
 * the session, the guard runs before the bodyparser: the refused request has no body parsed and
 * no file written to a temporary disk, as the origin barrier does.
 *
 * Router middleware, so it runs on every matched route, before the named ones
 * (_doc-lib/adonisjs.md#guides/basics/middleware, https://docs.adonisjs.com/guides/basics/middleware,
 * "Middleware stacks": the router stack "runs after route matching but before named middleware
 * and handlers"). `route.middleware.all()` and the `name` of a named entry are read in the
 * installed type (`@adonisjs/http-server` `build/src/types/route.d.ts`, `StoreRouteMiddleware`).
 */
export default class SessionRequiredMiddleware {
  /**
   * The named middleware that decide the entrance: `auth` asks for the session, `silentAuth`
   * declares it optional, `public` declares the route open, and `documentation` is its own guard
   * (404 to whoever does not operate the installation). A role middleware alone is not one: it
   * only narrows what `auth` let in.
   */
  static readonly DOORS: ReadonlySet<string> = new Set([
    'auth',
    'silentAuth',
    'public',
    'documentation',
  ])

  async handle(context: HttpContext, next: NextFn) {
    if (!SessionRequiredMiddleware.hasDoor(context.route))
      throw HTTPException.Unauthorized(
        context.i18n.t('errors.unauthorized'),
        'AUTHENTICATION_REQUIRED',
      )

    await next()
  }

  /** Whether the chain of the route names at least one door. */
  static hasDoor(route: RouteChain | undefined): boolean {
    return SessionRequiredMiddleware.doorsOf(route).length > 0
  }

  /** The doors on the chain of the route, in the order written; none without a route. */
  static doorsOf(route: RouteChain | undefined): ReadonlyArray<string> {
    if (!route) return []

    return [...route.middleware.all()]
      .map((entry) => {
        // A closure (a limiter, an inline function) has no name of the `router.named` collection.
        if (typeof entry === 'function') return null

        return entry.name ?? null
      })
      .filter((name) => name !== null)
      .filter((name) => SessionRequiredMiddleware.DOORS.has(name))
  }
}
