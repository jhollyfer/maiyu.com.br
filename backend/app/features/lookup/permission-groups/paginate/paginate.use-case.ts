import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  PAGINATION,
  SORT_DIRECTION,
  left,
  right,
  type Actor,
  type Either,
  type LookupPermissionGroupResponse,
  type Merge,
  type Paginated,
} from '@maiyu/shared'

import { LookupPermissionGroupPresenter } from '../permission-groups.presenter.ts'

import HTTPException from '#exceptions/http.exception'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import type { LookupPermissionGroupPaginatePayload } from '#validators/lookup/permission-groups.validator'

type Payload = Merge<LookupPermissionGroupPaginatePayload, { actor: Actor }>
type Response = Either<HTTPException, Paginated<LookupPermissionGroupResponse>>

/**
 * The group picker of the accounts screen (DECISIONS.md #1225): the live groups by name, for who
 * holds `USERS_MANAGE` and hands groups to accounts without managing groups (the groups listing
 * asks for `GROUPS_MANAGE`). Each one carries `assignable`, the grant ceiling answered by the entity
 * (`PermissionGroup.grantableBy`) over the permissions `auth()` read for this request: the picker
 * disables what `PUT /administration/users/:id/groups` would refuse. What a group grants is not
 * answered here.
 */
@inject()
export default class LookupPermissionGroupPaginateUseCase {
  constructor(
    private readonly groups: PermissionGroupRepository,
    private readonly i18n: I18n,
  ) {}

  async execute({ actor, ...payload }: Payload): Promise<Response> {
    try {
      const page = await this.groups.paginate({
        page: payload.page ?? PAGINATION.PAGE,
        perPage: payload.perPage ?? PAGINATION.PER_PAGE,
        search: payload.search,
        sort: 'name',
        direction: SORT_DIRECTION.ASC,
      })

      return right({
        meta: page.meta,
        data: page.data.map((group) =>
          LookupPermissionGroupPresenter.show(group, actor),
        ),
      })
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[lookup/permission-groups > paginate][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'LOOKUP_PERMISSION_GROUP_PAGINATE_ERROR',
        ),
      )
    }
  }
}
