import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  TRASHED_MODE,
  left,
  right,
  type AdministrationPermissionGroupResponse,
  type Either,
} from '@maiyu/shared'

import { AdministrationPermissionGroupPresenter } from '../permission-groups.presenter.ts'

import type { IdentifierPayload } from '#core/validator'
import HTTPException from '#exceptions/http.exception'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'

type Payload = IdentifierPayload
type Response = Either<HTTPException, AdministrationPermissionGroupResponse>

/** One group, live or in the trash: who manages groups opens the archived one to bring it back. */
@inject()
export default class AdministrationPermissionGroupShowUseCase {
  constructor(
    private readonly groups: PermissionGroupRepository,
    private readonly i18n: I18n,
  ) {}

  async execute({ id }: Payload): Promise<Response> {
    try {
      const group = await this.groups.findWritable(id, TRASHED_MODE.WITH)
      if (!group)
        return left(
          HTTPException.NotFound(
            this.i18n.t('groups.not_found'),
            'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
          ),
        )

      return right(AdministrationPermissionGroupPresenter.show(group))
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/permission-groups > show][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_PERMISSION_GROUP_SHOW_ERROR',
        ),
      )
    }
  }
}
