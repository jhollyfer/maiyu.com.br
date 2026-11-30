import { inject } from '@adonisjs/core'
import { I18n } from '@adonisjs/i18n'

import type { User } from '#domain/user/user.entity'
import HTTPException from '#exceptions/http.exception'
import { TRASH_ACTION, TrashUseCaseBase } from '#features/_shared.trash.base'
import { UserRepository } from '#repositories/user/user.repository'
import { ClockContract } from '#services/clock/clock.contract'

/**
 * Deletes the account for good, only from the trash, so one click never loses a live account. Its
 * sessions, memberships and e-mail tokens go with it (`ON DELETE CASCADE`); the files and charges
 * it touched keep the row with the reference set to `null`.
 * Who may (`UserPolicy.trash`: another account the session outranks) is checked in the controller.
 */
@inject()
export default class AdministrationUserDeleteUseCase extends TrashUseCaseBase<
  User,
  null
> {
  protected readonly action = TRASH_ACTION.DELETE
  protected readonly logTag = '[administration/users > delete][error]'

  constructor(
    protected readonly repository: UserRepository,
    protected readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {
    super()
  }

  protected notFound(): HTTPException {
    return HTTPException.NotFound(
      this.i18n.t('users.not_found'),
      'ADMINISTRATION_USER_NOT_FOUND',
    )
  }

  protected conflict(): HTTPException {
    return HTTPException.Conflict(
      this.i18n.t('users.not_archived'),
      'USER_NOT_ARCHIVED',
    )
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'ADMINISTRATION_USER_DELETE_ERROR',
    )
  }

  protected output(): null {
    return null
  }
}
