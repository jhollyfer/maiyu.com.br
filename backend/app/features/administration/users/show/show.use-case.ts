import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  TRASHED_MODE,
  left,
  right,
  type AdministrationUserResponse,
  type Either,
} from '@maiyu/shared'

import { AdministrationUserPresenter } from '../users.presenter.ts'

import type { IdentifierPayload } from '#core/validator'
import HTTPException from '#exceptions/http.exception'
import { UserRepository } from '#repositories/user/user.repository'

type Payload = IdentifierPayload
type Response = Either<HTTPException, AdministrationUserResponse>

/** One account, live or in the trash: the staff opens the archived one to bring it back. */
@inject()
export default class AdministrationUserShowUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly i18n: I18n,
  ) {}

  async execute({ id }: Payload): Promise<Response> {
    try {
      const user = await this.users.findWritable(id, TRASHED_MODE.WITH)
      if (!user)
        return left(
          HTTPException.NotFound(
            this.i18n.t('users.not_found'),
            'ADMINISTRATION_USER_NOT_FOUND',
          ),
        )

      return right(AdministrationUserPresenter.show(user))
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/users > show][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_USER_SHOW_ERROR',
        ),
      )
    }
  }
}
