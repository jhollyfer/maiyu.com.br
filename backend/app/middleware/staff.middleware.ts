import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import { PLATFORM_STAFF_ROLES, type UserRole } from '@maiyu/shared'

import HTTPException from '#exceptions/http.exception'

/**
 * The panel's staff, from either side (DECISIONS.md #850): whoever holds one of `roles` in the
 * active tenant, **or** the platform's own staff (`PLATFORM_STAFF_ROLES`, DECISIONS.md #404), who
 * work above the tenants and so have no tenant role. It is for the module both read, like the
 * audit trail; `role()` stays the tenant's alone and `platform()` the platform's alone, and the
 * two do not combine on one route because a chain of access middleware is an intersection
 * (`scripts/openapi/emit.ts`, `readProtection`). What each reads is the scope's call, not this
 * guard's: the tenant's staff its tenant, the platform's staff the platform's own rows.
 * Runs after `middleware.auth()` on the group and answers the same `403` as `role.middleware.ts`.
 */
export default class StaffMiddleware {
  async handle(
    context: HttpContext,
    next: NextFn,
    options: { roles: ReadonlyArray<UserRole> },
  ) {
    const role = context.actor.tenant?.role
    const tenantStaff = role !== undefined && options.roles.includes(role)
    const platformStaff = PLATFORM_STAFF_ROLES.includes(
      context.actor.platformRole,
    )

    if (!tenantStaff && !platformStaff) {
      throw HTTPException.Forbidden(
        context.i18n.t('errors.access_denied'),
        'ACCESS_DENIED',
      )
    }

    await next()
  }
}
