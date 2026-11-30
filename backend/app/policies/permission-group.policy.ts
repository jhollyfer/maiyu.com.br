import type { AuthorizationResponse } from '@adonisjs/bouncer'

import type { Actor } from '@maiyu/shared'

import {
  PermissionGroup,
  type PermissionGroupDraft,
  type PermissionGroupEdit,
} from '#domain/permission-group/permission-group.entity'
import type { PermissionGroupRefusal } from '#domain/permission-group/permission-group.errors'
import PermissionPolicy from '#policies/permission-policy.base'

/**
 * Who writes which group in `/administration/permission-groups` (DECISIONS.md #1165). The route
 * group already let in only who holds `GROUPS_MANAGE` (`middleware.can()`); here is the rule per
 * group, written once in the entity (`PermissionGroup`) so the bulk archive, which skips instead of
 * refusing, reads the same rule:
 *
 * - the grant ceiling: nobody creates, edits, archives, restores or deletes a group with a
 *   permission it does not hold itself;
 * - the self-lock: nobody takes `GROUPS_MANAGE` or `USERS_MANAGE` from its own account by editing or
 *   archiving a group it is in;
 * - a system group is never archived;
 * - the sign-up group (`signUpSlug`, the project's `SIGN_UP_GROUP`) receives no management
 *   permission, from anyone (DECISIONS.md #1168).
 *
 * A missing group is `404`; one the session sees and may not touch is `403`, since the listing
 * already shows every group to who manages groups (`_standards/backend.md` §4.6). `held` are the
 * live groups of the session's own account, read by the controller.
 *
 * Authorization: _doc-lib/adonisjs.md#guides/auth/authorization,
 * https://docs.adonisjs.com/guides/auth/authorization.
 */
export default class PermissionGroupPolicy extends PermissionPolicy {
  /** The denial of each refusal of the entity. */
  private static readonly DENIALS = {
    PERMISSION_GROUP_CEILING: (policy) => policy.ceiling(),
    PERMISSION_GROUP_SELF_LOCK: (policy) => policy.selfLock(),
    PERMISSION_GROUP_SYSTEM: (policy) => policy.system(),
    PERMISSION_GROUP_SIGN_UP: (policy) => policy.signUp(),
  } satisfies Record<
    PermissionGroupRefusal['code'],
    (policy: PermissionGroupPolicy) => AuthorizationResponse
  >

  create(
    actor: Actor,
    draft: PermissionGroupDraft,
    signUpSlug: string | null,
  ): true | AuthorizationResponse {
    const allowed = PermissionGroup.bornBy(actor, draft, signUpSlug)
    if (allowed.isRight()) return true

    return PermissionGroupPolicy.DENIALS[allowed.value.code](this)
  }

  update(
    actor: Actor,
    group: PermissionGroup | null,
    edit: PermissionGroupEdit,
    held: ReadonlyArray<PermissionGroup>,
    signUpSlug: string | null,
  ): true | AuthorizationResponse {
    if (!group) return this.notFound()
    const allowed = group.editableBy(actor, edit, held, signUpSlug)
    if (allowed.isRight()) return true

    return PermissionGroupPolicy.DENIALS[allowed.value.code](this)
  }

  archive(
    actor: Actor,
    group: PermissionGroup | null,
    held: ReadonlyArray<PermissionGroup>,
  ): true | AuthorizationResponse {
    if (!group) return this.notFound()
    const allowed = group.archivableBy(actor, held)
    if (allowed.isRight()) return true

    return PermissionGroupPolicy.DENIALS[allowed.value.code](this)
  }

  /**
   * `unarchive` and `delete`, on a group in the trash: it grants nothing there, so only the ceiling
   * is asked. Restoring gives its permissions back to its members; deleting ends it for good.
   */
  restore(
    actor: Actor,
    group: PermissionGroup | null,
  ): true | AuthorizationResponse {
    if (!group) return this.notFound()
    if (group.grantableBy(actor).isLeft()) return this.ceiling()

    return true
  }

  private notFound(): AuthorizationResponse {
    return this.hidden(
      'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
      'groups.not_found',
    )
  }

  private ceiling(): AuthorizationResponse {
    return this.forbidden(
      'ADMINISTRATION_PERMISSION_GROUP_CEILING',
      'groups.ceiling',
    )
  }

  private selfLock(): AuthorizationResponse {
    return this.forbidden(
      'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
      'groups.self_lock',
    )
  }

  private signUp(): AuthorizationResponse {
    return this.forbidden(
      'ADMINISTRATION_PERMISSION_GROUP_SIGN_UP',
      'groups.sign_up',
    )
  }

  private system(): AuthorizationResponse {
    return this.forbidden(
      'ADMINISTRATION_PERMISSION_GROUP_SYSTEM',
      'groups.system',
    )
  }
}
