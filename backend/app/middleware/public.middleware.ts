import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * The mark of a route that answers without a session (`_standards/backend.md` §4.10, "Negar por
 * padrão no router"; DECISIONS.md #1112): the sign-in, the refresh, the health check, the public
 * storefront, a signed webhook. It does nothing to the request. `session-required.middleware.ts`
 * reads the name `public` on the route, as `authz:check` reads `silentAuth`, so a route is public
 * because someone wrote it, never because someone forgot `auth()`.
 */
export default class PublicMiddleware {
  async handle(_context: HttpContext, next: NextFn) {
    await next()
  }
}
