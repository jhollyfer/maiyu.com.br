import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  TRASHED_MODE,
  left,
  type Actor,
  type AdministrationPermissionGroupResponse,
  type Either,
} from '@maiyu/shared'

import { AdministrationPermissionGroupPresenter } from '../permission-groups.presenter.ts'

import type { IdentifierPayload } from '#core/validator'
import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import HTTPException from '#exceptions/http.exception'
import { PermissionGroupRefusal } from '#features/_shared.permission-group-refusal'
import { PermissionSecurity } from '#features/_shared.permission-security'
import { TRASH_ACTION, TrashUseCaseBase } from '#features/_shared.trash.base'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { ClockContract } from '#services/clock/clock.contract'

type Response = Either<HTTPException, AdministrationPermissionGroupResponse>

/**
 * Sends the group to the trash (`_standards/backend.md` §4.8). It stops granting at the next
 * request of each account in it, keeps its members for when it is restored, and frees its slug.
 *
 * `PermissionGroupPolicy.archive` already answered in the controller, over a read without a lock.
 * `archiveBy` takes the lock every permission change takes (`lockForChange`), reads the session's
 * groups and the group again and asks the same rule of the entity, in the unit of work in which the
 * trash base writes (DECISIONS.md #1169, #1170): two archives at once, of the same session or of
 * two managers that archive each other's group, are judged one after the other, and the second is
 * the `403` of the self-lock or of the grant ceiling. Never a system group, a group above the session nor the one that gives the session
 * its management; the entity refuses the system group in the transition too.
 */
@inject()
export default class AdministrationPermissionGroupArchiveUseCase extends TrashUseCaseBase<
  PermissionGroup,
  AdministrationPermissionGroupResponse
> {
  protected readonly action = TRASH_ACTION.ARCHIVE
  protected readonly logTag =
    '[administration/permission-groups > archive][error]'

  constructor(
    protected readonly repository: PermissionGroupRepository,
    protected readonly clock: ClockContract,
    private readonly unitOfWork: UnitOfWork,
    private readonly i18n: I18n,
  ) {
    super()
  }

  /** The archive by a session: the lock, the rule over the locked rows and the write, together. */
  async archiveBy(actor: Actor, payload: IdentifierPayload): Promise<Response> {
    try {
      const result = await this.unitOfWork.run(async (): Promise<Response> => {
        await this.repository.lockForChange()
        const held = await this.repository.heldBy(actor.id)
        const group = await this.repository.findWritable(
          payload.id,
          TRASHED_MODE.WITH,
        )
        if (!group) return left(this.notFound())

        const allowed = group.archivableBy(
          PermissionGroup.capability(actor, held),
          held,
        )
        if (allowed.isLeft())
          return left(PermissionGroupRefusal.refused(allowed.value, this.i18n))

        return this.execute(payload)
      })
      if (result.isRight())
        PermissionSecurity.group(
          payload.id,
          PermissionSecurity.REASONS.GROUP_ARCHIVED,
        )

      return result
    } catch (error) {
      HttpContext.getOrFail().logger.error({ err: error }, this.logTag)

      return left(this.failure())
    }
  }

  protected notFound(): HTTPException {
    return HTTPException.NotFound(
      this.i18n.t('groups.not_found'),
      'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
    )
  }

  protected conflict(): HTTPException {
    return HTTPException.Conflict(
      this.i18n.t('groups.already_archived'),
      'PERMISSION_GROUP_ALREADY_ARCHIVED',
    )
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'ADMINISTRATION_PERMISSION_GROUP_ARCHIVE_ERROR',
    )
  }

  protected output(
    group: PermissionGroup,
  ): AdministrationPermissionGroupResponse {
    return AdministrationPermissionGroupPresenter.show(group)
  }
}
