/*
|--------------------------------------------------------------------------
| HTTP kernel file
|--------------------------------------------------------------------------
|
| The HTTP kernel file is used to register the middleware with the server
| or the router.
|
*/

import router from '@adonisjs/core/services/router'
import server from '@adonisjs/core/services/server'

/**
 * The error handler is used to convert an exception
 * to a HTTP response.
 */
server.errorHandler(() => import('#exceptions/handler'))

/**
 * The server middleware stack runs middleware on all the HTTP
 * requests, even if there is no route registered for
 * the request URL.
 */
server.use([
  // First: every request runs inside the tenant context's request mark, so nothing of it declares
  // every tenant, not even after leaving the `HttpContext` (DECISIONS.md #1013).
  () => import('#middleware/tenant-request.middleware'),
  () => import('#middleware/force-json-response.middleware'),
  () => import('#middleware/container-bindings.middleware'),
  // Security headers before everything that can refuse: the CORS response,
  // the forbidden-origin one and the 404 also go out with `X-Frame-Options` and HSTS
  // (_standards/backend.md §4.10, "Chain order").
  () => import('@adonisjs/shield/shield_middleware'),
  () => import('@adonisjs/cors/cors_middleware'),
  // After CORS (_standards/backend.md §5.7 item 8, `DECISIONS.md` #339): a
  // response tied to a session is never cacheable, its errors included.
  () => import('#middleware/private-cache.middleware'),
])

/**
 * The router middleware stack runs middleware on all the HTTP
 * requests with a registered route.
 */
router.use([
  // First: every error below (origin, authentication, role) already goes out in the
  // language of whoever asked (_standards/i18n.md §3).
  () => import('#middleware/detect-user-locale.middleware'),
  /**
   * Before the bodyparser, on purpose.
   *
   * The barrier decides by method and `Content-Type`, which are headers - it needs
   * no body at all. After the bodyparser, a `multipart` from a forbidden origin would
   * be read in full, written to a temporary disk and only then refused:
   * all the work, for a request that never had permission.
   */
  () => import('#middleware/origin.middleware'),
  // Before the body and the session: a route parameter with a NUL or another control byte is
  // 404 before anything binds it in a query (DECISIONS.md #967).
  () => import('#middleware/route-params.middleware'),
  // Deny by default, before the body: a route whose chain names no door (`auth`, `silentAuth`,
  // `public`, `documentation`) is 401 for everyone (DECISIONS.md #1112).
  () => import('#middleware/session-required.middleware'),
  () => import('@adonisjs/core/bodyparser_middleware'),
  () => import('@adonisjs/auth/initialize_auth_middleware'),
  () => import('#middleware/silent-auth.middleware'),
  () => import('#middleware/initialize-bouncer.middleware'),
])

/**
 * Named middleware collection must be explicitly assigned to
 * the routes or the routes group.
 */
export const middleware = router.named({
  documentation: () => import('#middleware/documentation.middleware'),
  auth: () => import('#middleware/auth.middleware'),
  /**
   * Marks the route whose session is optional (answers anyone, personalizes for whoever signed
   * in). The check itself already ran in the global `silent-auth`; this name is what
   * `authz:check` reads to class the route as `optional` (DECISIONS.md #561).
   */
  silentAuth: () => import('#middleware/silent-auth.middleware'),
  /**
   * Marks the route that answers without a session. It does nothing to the request: the name is
   * what `session-required.middleware.ts` reads to let the route through (DECISIONS.md #1112).
   */
  public: () => import('#middleware/public.middleware'),
  // The permission of the account's groups, and the platform owner (_standards/backend.md §4.14).
  can: () => import('#middleware/can.middleware'),
  owner: () => import('#middleware/owner.middleware'),
  role: () => import('#middleware/role.middleware'),
  platform: () => import('#middleware/platform.middleware'),
  staff: () => import('#middleware/staff.middleware'),
  publicTenant: () => import('#middleware/public-tenant.middleware'),
  customer: () => import('#middleware/customer.middleware'),
  credentialTenant: () => import('#middleware/credential-tenant.middleware'),
})
