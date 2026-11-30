import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  PAGINATION,
  left,
  right,
  type AdministrationPermissionGroupResponse,
  type Either,
  type Paginated,
} from '@maiyu/shared'

import { AdministrationPermissionGroupPresenter } from '../permission-groups.presenter.ts'

import HTTPException from '#exceptions/http.exception'
import { Sort } from '#features/_shared.sort'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import type { AdministrationPermissionGroupPaginatePayload } from '#validators/administration/permission-groups.validator'

type Payload = AdministrationPermissionGroupPaginatePayload
type Response = Either<
  HTTPException,
  Paginated<AdministrationPermissionGroupResponse>
>

/** The permission groups, for who manages them (DECISIONS.md #1165): by name unless `?sort` says otherwise. */
@inject()
export default class AdministrationPermissionGroupPaginateUseCase {
  constructor(
    private readonly groups: PermissionGroupRepository,
    private readonly i18n: I18n,
  ) {}

  async execute(payload: Payload): Promise<Response> {
    try {
      const [sort, direction] = Sort.order(payload, 'name')
      const page = await this.groups.paginate({
        page: payload.page ?? PAGINATION.PAGE,
        perPage: payload.perPage ?? PAGINATION.PER_PAGE,
        search: payload.search,
        trashed: payload.trashed,
        sort,
        direction,
      })

      return right({
        meta: page.meta,
        data: page.data.map((group) =>
          AdministrationPermissionGroupPresenter.show(group),
        ),
      })
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/permission-groups > paginate][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_PERMISSION_GROUP_PAGINATE_ERROR',
        ),
      )
    }
  }
}
