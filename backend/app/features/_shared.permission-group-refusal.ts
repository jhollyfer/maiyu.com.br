import type { I18n } from '@adonisjs/i18n'

import type {
  PermissionGroupRefusal as PermissionGroupFact,
  PermissionGroupSlugTaken,
} from '#domain/permission-group/permission-group.errors'
import HTTPException from '#exceptions/http.exception'
import { RefusalBase, type RefusalTable } from '#features/_shared.refusal.base'

/**
 * Each refusal of the permission groups a use case answers by itself, as an HTTP response
 * (`_standards/domain.md` §2, DECISIONS.md #1165). The `403`s are the ones of
 * `PermissionGroupPolicy` (code and key), for the use case that asks the entity again over the rows
 * it reads under the lock, in its own unit of work (DECISIONS.md #1169): the response does not
 * depend on which of the two reads refused. The response never lists which permissions exceed: the
 * session already knows what it holds.
 */
export class PermissionGroupRefusal extends RefusalBase {
  private static readonly TABLE = {
    PERMISSION_GROUP_CEILING: (_fact, i18n) =>
      HTTPException.Forbidden(
        i18n.t('groups.ceiling'),
        'ADMINISTRATION_PERMISSION_GROUP_CEILING',
      ),
    PERMISSION_GROUP_SELF_LOCK: (_fact, i18n) =>
      HTTPException.Forbidden(
        i18n.t('groups.self_lock'),
        'ADMINISTRATION_PERMISSION_GROUP_SELF_LOCK',
      ),
    PERMISSION_GROUP_SIGN_UP: (_fact, i18n) =>
      HTTPException.Forbidden(
        i18n.t('groups.sign_up'),
        'ADMINISTRATION_PERMISSION_GROUP_SIGN_UP',
      ),
    PERMISSION_GROUP_SYSTEM: (_fact, i18n) =>
      HTTPException.Forbidden(
        i18n.t('groups.system'),
        'ADMINISTRATION_PERMISSION_GROUP_SYSTEM',
      ),
  } satisfies RefusalTable<PermissionGroupFact>

  /** The grant ceiling, the self-lock or the system group, refused over the locked rows. */
  static refused(refusal: PermissionGroupFact, i18n: I18n): HTTPException {
    return PermissionGroupRefusal.translate(
      PermissionGroupRefusal.TABLE,
      refusal.code,
      refusal,
      i18n,
    )
  }

  /**
   * Another live group holds the slug: `409` pointing at the field. Who manages groups sees the
   * listing, so the conflict reveals nothing it could not read.
   */
  static slugTaken(_fact: PermissionGroupSlugTaken, i18n: I18n): HTTPException {
    return HTTPException.Conflict(
      i18n.t('groups.slug_taken'),
      'PERMISSION_GROUP_SLUG_TAKEN',
      { slug: i18n.t('groups.slug_taken_field') },
    )
  }
}
