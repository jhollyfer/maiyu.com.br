import { inject } from '@adonisjs/core'
import { I18n } from '@adonisjs/i18n'

import type {
  AdministrationPermissionGroupResponse,
  Either,
} from '@maiyu/shared'

import { AdministrationPermissionGroupPresenter } from '../permission-groups.presenter.ts'

import type { IdentifierPayload } from '#core/validator'
import type { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import HTTPException from '#exceptions/http.exception'
import { PermissionSecurity } from '#features/_shared.permission-security'
import { TRASH_ACTION, TrashUseCaseBase } from '#features/_shared.trash.base'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { ClockContract } from '#services/clock/clock.contract'

/**
 * Brings the group back from the trash (`_standards/backend.md` §4.8): it grants again, to the
 * members it kept, at their next request. Who may (`PermissionGroupPolicy.restore`: a group within
 * the session's ceiling) is checked in the controller.
 *
 * The slug is unique among the live groups only, so another group may have taken it while this one
 * was in the trash: the repository answers the fact and the response is the `409`, nothing restored.
 */
@inject()
export default class AdministrationPermissionGroupUnarchiveUseCase extends TrashUseCaseBase<
  PermissionGroup,
  AdministrationPermissionGroupResponse
> {
  protected readonly action = TRASH_ACTION.UNARCHIVE
  protected readonly logTag =
    '[administration/permission-groups > unarchive][error]'

  constructor(
    protected readonly repository: PermissionGroupRepository,
    protected readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {
    super()
  }

  override async execute(
    payload: IdentifierPayload,
  ): Promise<Either<HTTPException, AdministrationPermissionGroupResponse>> {
    const result = await super.execute(payload)
    if (result.isRight())
      PermissionSecurity.group(
        payload.id,
        PermissionSecurity.REASONS.GROUP_RESTORED,
      )

    return result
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

  /** The only fact `PermissionGroupRepository.save` answers: the slug of another live group. */
  protected override refused(): HTTPException {
    return HTTPException.Conflict(
      this.i18n.t('groups.slug_taken'),
      'PERMISSION_GROUP_SLUG_TAKEN',
    )
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'ADMINISTRATION_PERMISSION_GROUP_UNARCHIVE_ERROR',
    )
  }

  protected output(
    group: PermissionGroup,
  ): AdministrationPermissionGroupResponse {
    return AdministrationPermissionGroupPresenter.show(group)
  }
}
