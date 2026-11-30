import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  PAGINATION,
  left,
  right,
  type AdministrationUserResponse,
  type Either,
  type Paginated,
} from '@maiyu/shared'

import { AdministrationUserPresenter } from '../users.presenter.ts'

import HTTPException from '#exceptions/http.exception'
import { Sort } from '#features/_shared.sort'
import { UserRepository } from '#repositories/user/user.repository'
import type { AdministrationUserPaginatePayload } from '#validators/administration/users.validator'

type Payload = AdministrationUserPaginatePayload
type Response = Either<HTTPException, Paginated<AdministrationUserResponse>>

/** The accounts of the platform, for its staff (DECISIONS.md #953): by name unless `?sort` says otherwise. */
@inject()
export default class AdministrationUserPaginateUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly i18n: I18n,
  ) {}

  async execute(payload: Payload): Promise<Response> {
    try {
      const [sort, direction] = Sort.order(payload, 'name')
      const page = await this.users.paginate({
        page: payload.page ?? PAGINATION.PAGE,
        perPage: payload.perPage ?? PAGINATION.PER_PAGE,
        search: payload.search,
        trashed: payload.trashed,
        platformRole: payload.platformRole,
        status: payload.status,
        sort,
        direction,
      })

      return right({
        meta: page.meta,
        data: page.data.map((user) => AdministrationUserPresenter.show(user)),
      })
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/users > paginate][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_USER_PAGINATE_ERROR',
        ),
      )
    }
  }
}
