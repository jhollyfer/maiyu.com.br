import { inject } from '@adonisjs/core'
import { I18n } from '@adonisjs/i18n'

import type { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import HTTPException from '#exceptions/http.exception'
import { TRASH_ACTION, TrashUseCaseBase } from '#features/_shared.trash.base'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { ClockContract } from '#services/clock/clock.contract'

/**
 * Deletes the group for good, only from the trash (`_standards/backend.md` §4.8): its grants and
 * its memberships go with it, by the foreign keys. A system group never reaches here, because it is
 * never archived. Who may (`PermissionGroupPolicy.restore`) is checked in the controller. An
 * archived group grants nothing, so no permission changes here and no security line is written.
 */
@inject()
export default class AdministrationPermissionGroupDeleteUseCase extends TrashUseCaseBase<
  PermissionGroup,
  null
> {
  protected readonly action = TRASH_ACTION.DELETE
  protected readonly logTag =
    '[administration/permission-groups > delete][error]'

  constructor(
    protected readonly repository: PermissionGroupRepository,
    protected readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {
    super()
  }

  protected notFound(): HTTPException {
    return HTTPException.NotFound(
      this.i18n.t('groups.not_found'),
      'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
    )
  }

  protected conflict(): HTTPException {
    return HTTPException.Conflict(
      this.i18n.t('groups.not_archived'),
      'PERMISSION_GROUP_NOT_ARCHIVED',
    )
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'ADMINISTRATION_PERMISSION_GROUP_DELETE_ERROR',
    )
  }

  protected output(): null {
    return null
  }
}
