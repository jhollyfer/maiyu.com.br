import type { I18n } from '@adonisjs/i18n'

import type {
  UserAdministrationRefusal,
  UserError,
} from '#domain/user/user.errors'
import HTTPException from '#exceptions/http.exception'
import { RefusalBase, type RefusalTable } from '#features/_shared.refusal.base'

/**
 * Each refusal of the account in `/administration/users` as an HTTP response (`_standards/domain.md`
 * §2). An e-mail or a phone that belongs to another account is `409` pointing at the field
 * (DECISIONS.md #953): the staff sees the listing, so the conflict reveals nothing it could not read.
 * The profile's table (`ProfileRefusal`) answers the same facts with `422`, because there the owner
 * typed its own contact.
 */
export class AdministrationUserRefusal extends RefusalBase {
  private static readonly TABLE = {
    USER_EMAIL_TAKEN: (_fact, i18n) =>
      HTTPException.Conflict(i18n.t('users.email_taken'), 'USER_EMAIL_TAKEN', {
        email: i18n.t('users.email_taken_field'),
      }),
    USER_PHONE_TAKEN: (_fact, i18n) =>
      HTTPException.Conflict(i18n.t('users.phone_taken'), 'USER_PHONE_TAKEN', {
        phone: i18n.t('users.phone_taken_field'),
      }),
    // The validator asks for the e-mail or the phone and a non-blank name before the entity: reaching
    // these is a defect, a `500`.
    USER_CONTACT_REQUIRED: (_fact, i18n) =>
      HTTPException.InternalServerError(
        i18n.t('errors.internal'),
        'ADMINISTRATION_USER_SAVE_ERROR',
      ),
    USER_NAME_EMPTY: (_fact, i18n) =>
      HTTPException.InternalServerError(
        i18n.t('errors.internal'),
        'ADMINISTRATION_USER_SAVE_ERROR',
      ),
    // The staff never changes the password of an account that exists, so this fact is not reached.
    PASSWORD_SAME_AS_CURRENT: (_fact, i18n) =>
      HTTPException.InternalServerError(
        i18n.t('errors.internal'),
        'ADMINISTRATION_USER_SAVE_ERROR',
      ),
  } satisfies RefusalTable<UserError>

  /**
   * The same `403`s as `UserPolicy` (code and key), for the use case that asks again over the
   * locked row: the response does not depend on which of the two reads refused.
   */
  private static readonly ADMINISTRATION = {
    USER_PRIVILEGED: (_fact, i18n) =>
      HTTPException.Forbidden(
        i18n.t('users.privileged'),
        'ADMINISTRATION_USER_PRIVILEGED',
      ),
    USER_SELF: (_fact, i18n) =>
      HTTPException.Forbidden(i18n.t('users.self'), 'ADMINISTRATION_USER_SELF'),
    USER_ROLE_FORBIDDEN: (_fact, i18n) =>
      HTTPException.Forbidden(
        i18n.t('users.role_forbidden'),
        'ADMINISTRATION_USER_ROLE_FORBIDDEN',
      ),
  } satisfies RefusalTable<UserAdministrationRefusal>

  static refused(
    refusal: UserAdministrationRefusal,
    i18n: I18n,
  ): HTTPException {
    return AdministrationUserRefusal.translate(
      AdministrationUserRefusal.ADMINISTRATION,
      refusal.code,
      refusal,
      i18n,
    )
  }

  static http(error: UserError, i18n: I18n): HTTPException {
    return AdministrationUserRefusal.translate(
      AdministrationUserRefusal.TABLE,
      error.code,
      error,
      i18n,
    )
  }
}
