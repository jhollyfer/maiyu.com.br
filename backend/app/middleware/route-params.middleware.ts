import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import HTTPException from '#exceptions/http.exception'

/**
 * The guard of every route parameter, public or private (DECISIONS.md #967): a value with a NUL or
 * another control character (Unicode `Cc`: C0, DEL and C1) answers 404 before any middleware or
 * controller reads it.
 *
 * A parameter is free text from the URL (`/pt-br/%00/...`). PostgreSQL cannot hold a NUL in a text
 * column, so the driver refuses a query that binds one with `invalid byte sequence for encoding
 * "UTF8"`, and the use case turned it into a 500 (simple-hub `_shared.storefront-lookup.ts`). Only
 * the `:city` of `public-city.middleware.ts` was protected, by its schema; a lookup by `slug`,
 * `sku` or any other key was not. Such a value names no row, so the answer is the one of any
 * unknown address. A control byte has no place in a slug, an id or a key: the guard refuses nothing
 * a route can mean.
 *
 * Only `\p{Cc}`, on purpose: the format and separator characters (`Cf`, `Zl`: U+200B, U+FEFF,
 * U+2028) are valid UTF-8 that Postgres stores and compares, so they reach the lookup, match no
 * row and fall into the route's own 404. Refusing them here would widen the guard past the byte
 * that turns into a 500.
 *
 * Router middleware, after the route matched (the parameters exist only then): after the locale,
 * so the 404 goes out in the language of whoever asked, and after the origin barrier, before the
 * bodyparser and the session lookup (`_standards/backend.md` §4.10, "Ordem da cadeia";
 * _doc-lib/adonisjs.md#guides/basics/middleware, https://docs.adonisjs.com/guides/basics/middleware).
 */
export default class RouteParamsMiddleware {
  /** A character of Unicode's `Cc` category; `\p{Cc}` and not a range, which `no-control-regex` refuses. */
  private static readonly CONTROL = /\p{Cc}/u

  async handle(context: HttpContext, next: NextFn) {
    if (RouteParamsMiddleware.carriesControl(context.params))
      throw HTTPException.NotFound(
        context.i18n.t('errors.not_found'),
        'RESOURCE_NOT_FOUND',
      )

    await next()
  }

  /** A wildcard parameter (`*`) is a list of segments: each one is checked. */
  private static carriesControl(params: Record<string, unknown>): boolean {
    return Object.values(params)
      .flat()
      .some(
        (value) =>
          typeof value === 'string' &&
          RouteParamsMiddleware.CONTROL.test(value),
      )
  }
}
