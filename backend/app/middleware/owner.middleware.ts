import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import { PLATFORM_ROLE } from '@maiyu/shared'

import HTTPException from '#exceptions/http.exception'

/**
 * Lets through only the platform owner (`_standards/backend.md` §4.14, DECISIONS.md #1050): the
 * installation's own settings, what no group may grant. The owner comes from the seed or from
 * `node ace owner:grant`, never from a screen; a group with every permission is still not the owner.
 * Always after `middleware.auth()`, and the refusal is the same `403` as `can()`.
 */
export default class OwnerMiddleware {
  async handle(context: HttpContext, next: NextFn) {
    if (context.actor.platformRole !== PLATFORM_ROLE.OWNER) {
      throw HTTPException.Forbidden(
        context.i18n.t('errors.access_denied'),
        'ACCESS_DENIED',
      )
    }

    await next()
  }
}
