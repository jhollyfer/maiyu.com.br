import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import { OriginConfig, corsOrigins } from '#config/cors'
import SecurityEvent from '#core/security-event'
import HTTPException from '#exceptions/http.exception'

/**
 * The CSRF barrier of the API, which authenticates by cookie.
 *
 * `SameSite=Lax` is not enough: a compromised sibling subdomain is *same-site* and
 * sends the cookie. So every method that is not `GET`/`HEAD`/`OPTIONS` checks
 * the origin against the same allowlist as CORS, **before the bodyparser**
 * (_standards/backend.md §4.10).
 *
 * The check looks at neither `Content-Type` nor body: `text/plain`, `multipart/form-data`
 * and an empty `POST` cross sites without preflight, and they are precisely the vector.
 *
 * - `Origin` present: must be in the allowlist.
 * - `Origin` absent: the browser's `Sec-Fetch-Site` applies, only `same-origin` or
 *   `none`.
 * - Neither: refuse. A legitimate server-to-server client enters through its own
 *   signed route: a name in `CORS_PROJECT.signedRoutes` (`config/cors.project.ts`), let through
 *   only with no browser trace at all, and authenticated by its signature in the use case.
 *
 * Holds in every environment, development included: `CORS_ORIGINS` in `.env`
 * lists the local frontend.
 */
@inject()
export default class OriginMiddleware {
  /** The methods that change no state and pass without an origin; public so the spec reads the same set. */
  static readonly SAFE_METHODS: ReadonlySet<string> = new Set([
    'GET',
    'HEAD',
    'OPTIONS',
  ])

  private static readonly TRUSTED_FETCH_SITES: ReadonlySet<string> = new Set([
    'same-origin',
    'none',
  ])

  /**
   * What a browser always sends on a write (one of them at least), and a webhook sender never: a
   * signed route that receives any of them is treated as a browser request.
   */
  private static readonly BROWSER_HEADERS: ReadonlyArray<string> = [
    'origin',
    'sec-fetch-site',
    'cookie',
    'authorization',
  ]

  constructor(private readonly config: OriginConfig) {}

  async handle(context: HttpContext, next: NextFn) {
    const safe = OriginMiddleware.SAFE_METHODS.has(context.request.method())

    if (
      !safe &&
      !this.isSignedCall(context) &&
      !this.isAllowed(context.request)
    ) {
      this.recordRefusal(context)

      throw HTTPException.Forbidden(
        context.i18n.t('errors.origin_not_allowed'),
        'ORIGIN_NOT_ALLOWED',
      )
    }

    await next()
  }

  /**
   * The `origin_refused` line (`core/security-event.ts`), with what only this middleware knows:
   * the origin that is not listed, or the `Sec-Fetch-Site` of a write without one. The handler
   * skips the generic `access_denied` of this code, so the refusal is one line.
   */
  private recordRefusal(context: HttpContext): void {
    const { request } = context
    const origin = request.header('origin')
    let reason = 'untrusted_fetch_site'
    if (origin) reason = 'origin_not_listed'

    SecurityEvent.record(context, SecurityEvent.EVENTS.ORIGIN_REFUSED, {
      reason,
      origin: SecurityEvent.text(origin),
      fetchSite: SecurityEvent.text(request.header('sec-fetch-site')),
    })
  }

  private isSignedCall({ request, route }: HttpContext): boolean {
    const name = route?.name
    if (name === undefined || !this.config.signedRoutes.includes(name))
      return false

    return OriginMiddleware.BROWSER_HEADERS.every(
      (header) => request.header(header) === undefined,
    )
  }

  private isAllowed(request: HttpContext['request']): boolean {
    const origin = request.header('origin')

    if (origin) return corsOrigins.includes(origin)

    const site = request.header('sec-fetch-site') ?? ''

    return OriginMiddleware.TRUSTED_FETCH_SITES.has(site)
  }
}
