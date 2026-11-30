import type { AuthorizationResponse } from '@adonisjs/bouncer'

import type { Actor, PlatformRole } from '@maiyu/shared'

import { User, type UserAdministration } from '#domain/user/user.entity'
import type { UserAdministrationRefusal } from '#domain/user/user.errors'
import SessionScopedPolicy from '#policies/session-scoped-policy.base'

/**
 * Who acts on which account in `/administration/users` (DECISIONS.md #953). The route group already
 * let only the platform's staff in (`platform({ roles: PLATFORM_STAFF_ROLES })`); here is the rule per
 * account, written once in the entity (`User.manageableBy`, `User.outranks`) so the bulk actions,
 * which skip instead of refusing, read the same rule:
 *
 * - an account acts on the accounts whose role it outranks (`PLATFORM_ROLE_RANK`): the owner on the
 *   staff and everyone else, the staff on everyone else; nobody on the owner;
 * - it grants only a role below its own, so the server decides how far a role goes up;
 * - on its own account it edits the name and the contact, never its role or status, and never sends
 *   it to the trash: the last administrator does not lock itself out by a click.
 *
 * A missing account is `404`; one the staff sees and may not touch is `403`, since the listing
 * already shows every account to the staff (`_standards/backend.md` §4.6).
 *
 * Authorization: _doc-lib/adonisjs.md#guides/auth/authorization,
 * https://docs.adonisjs.com/guides/auth/authorization.
 */
export default class UserPolicy extends SessionScopedPolicy {
  /** The denial of each refusal of `User.administrableBy`. */
  private static readonly DENIALS = {
    USER_PRIVILEGED: (policy) => policy.privileged(),
    USER_SELF: (policy) => policy.self(),
    USER_ROLE_FORBIDDEN: (policy) => policy.roleForbidden(),
  } satisfies Record<
    UserAdministrationRefusal['code'],
    (policy: UserPolicy) => AuthorizationResponse
  >

  create(actor: Actor, role: PlatformRole): true | AuthorizationResponse {
    if (!User.outranks(actor.platformRole, role)) return this.roleForbidden()

    return true
  }

  update(
    actor: Actor,
    user: User | null,
    patch: UserAdministration,
  ): true | AuthorizationResponse {
    if (!user) return this.notFound()
    const allowed = user.administrableBy(actor, patch)
    if (allowed.isRight()) return true

    return UserPolicy.DENIALS[allowed.value.code](this)
  }

  /** `archive`, `unarchive` and `delete`: another account the session outranks. */
  trash(actor: Actor, user: User | null): true | AuthorizationResponse {
    if (!user) return this.notFound()
    if (user.isSelf(actor)) return this.self()
    if (!user.manageableBy(actor)) return this.privileged()

    return true
  }

  private notFound(): AuthorizationResponse {
    return this.hidden('ADMINISTRATION_USER_NOT_FOUND', 'users.not_found')
  }

  private privileged(): AuthorizationResponse {
    return this.forbidden('ADMINISTRATION_USER_PRIVILEGED', 'users.privileged')
  }

  private self(): AuthorizationResponse {
    return this.forbidden('ADMINISTRATION_USER_SELF', 'users.self')
  }

  private roleForbidden(): AuthorizationResponse {
    return this.forbidden(
      'ADMINISTRATION_USER_ROLE_FORBIDDEN',
      'users.role_forbidden',
    )
  }
}
