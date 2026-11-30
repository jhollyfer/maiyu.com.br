import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  left,
  right,
  type AdministrationUserGroupsResponse,
  type Either,
} from '@maiyu/shared'

import { AdministrationUserGroupPresenter } from '../user-groups.presenter.ts'

import type { IdentifierPayload } from '#core/validator'
import HTTPException from '#exceptions/http.exception'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UserRepository } from '#repositories/user/user.repository'

type Payload = IdentifierPayload
type Response = Either<HTTPException, AdministrationUserGroupsResponse>

/**
 * The live groups of one live account, by name (DECISIONS.md #1165): what its capability is the
 * union of. An account that does not exist, or that is in the trash, is the `404` of the account.
 */
@inject()
export default class AdministrationUserGroupListUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly groups: PermissionGroupRepository,
    private readonly i18n: I18n,
  ) {}

  async execute({ id }: Payload): Promise<Response> {
    try {
      const user = await this.users.findById(id)
      if (!user)
        return left(
          HTTPException.NotFound(
            this.i18n.t('users.not_found'),
            'ADMINISTRATION_USER_NOT_FOUND',
          ),
        )

      return right(
        AdministrationUserGroupPresenter.list(
          await this.groups.heldBy(user.id),
        ),
      )
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/user-groups > list][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_USER_GROUP_LIST_ERROR',
        ),
      )
    }
  }
}
