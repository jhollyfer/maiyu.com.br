import { inject } from '@adonisjs/core'
import { I18n } from '@adonisjs/i18n'

import type { AdministrationUserResponse } from '@maiyu/shared'

import { AdministrationUserPresenter } from '../users.presenter.ts'

import type { User } from '#domain/user/user.entity'
import HTTPException from '#exceptions/http.exception'
import { TRASH_ACTION, TrashUseCaseBase } from '#features/_shared.trash.base'
import { UserRepository } from '#repositories/user/user.repository'
import { ClockContract } from '#services/clock/clock.contract'

/**
 * Sends the account to the trash (`_standards/backend.md` §4.8). The repository ends every session
 * of the account in the same write, and the guard refuses an archived account at the next request.
 * Who may (`UserPolicy.trash`: another account the session outranks) is checked in the controller.
 */
@inject()
export default class AdministrationUserArchiveUseCase extends TrashUseCaseBase<
  User,
  AdministrationUserResponse
> {
  protected readonly action = TRASH_ACTION.ARCHIVE
  protected readonly logTag = '[administration/users > archive][error]'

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
      this.i18n.t('users.already_archived'),
      'USER_ALREADY_ARCHIVED',
    )
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'ADMINISTRATION_USER_ARCHIVE_ERROR',
    )
  }

  protected output(user: User): AdministrationUserResponse {
    return AdministrationUserPresenter.show(user)
  }
}
