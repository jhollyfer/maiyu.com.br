import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import type { Permission } from '@maiyu/shared'

import HTTPException from '#exceptions/http.exception'

/**
 * Lets through only the account that holds `permission` (`_standards/backend.md` §4.14,
 * DECISIONS.md #1050): `middleware.can(PERMISSION.X)`, one permission per call, on the group, and
 * the stricter exception (the `DELETE`) with its own `can` on the route. The permissions are the
 * ones `auth()` read from the database for this request, so a change of groups holds on the next
 * one; the platform owner holds the whole catalog there, and has no other bypass here.
 *
 * Always after `middleware.auth()`: without a session the answer is its `401`. The `403` here means
 * the caller is known and lacks the permission; a record it cannot reach is the policy's `404`
 * (_doc-lib/adonisjs.md#guides/basics/middleware, https://docs.adonisjs.com/guides/basics/middleware,
 * "Named middleware can accept a third parameter for options").
 */
export default class CanMiddleware {
  async handle(context: HttpContext, next: NextFn, permission: Permission) {
    const permissions = context.actor.permissions ?? []

    if (!permissions.includes(permission)) {
      throw HTTPException.Forbidden(
        context.i18n.t('errors.access_denied'),
        'ACCESS_DENIED',
      )
    }

    await next()
  }
}
