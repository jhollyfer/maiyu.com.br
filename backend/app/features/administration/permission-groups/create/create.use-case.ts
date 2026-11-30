import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  left,
  right,
  type AdministrationPermissionGroupResponse,
  type Either,
} from '@maiyu/shared'

import { AdministrationPermissionGroupPresenter } from '../permission-groups.presenter.ts'

import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import HTTPException from '#exceptions/http.exception'
import { PermissionGroupRefusal } from '#features/_shared.permission-group-refusal'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { IdGeneratorContract } from '#services/id-generator/id-generator.contract'
import type { AdministrationPermissionGroupCreatePayload } from '#validators/administration/permission-groups.validator'

type Payload = AdministrationPermissionGroupCreatePayload
type Response = Either<HTTPException, AdministrationPermissionGroupResponse>

/**
 * A new group, born live and never the seed's (DECISIONS.md #1165). Which permissions the session
 * may put in it (the grant ceiling, `PermissionGroupPolicy.create`) is checked in the controller.
 * The group and its grants are one write of the repository; the slug of another live group is the
 * `409` at the field, and an archived group does not hold its slug.
 */
@inject()
export default class AdministrationPermissionGroupCreateUseCase {
  constructor(
    private readonly groups: PermissionGroupRepository,
    private readonly ids: IdGeneratorContract,
    private readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {}

  async execute(payload: Payload): Promise<Response> {
    try {
      const group = PermissionGroup.create({
        id: this.ids.uuid(),
        slug: payload.slug,
        name: payload.name,
        description: payload.description,
        permissions: payload.permissions,
        now: this.clock.now().toJSDate(),
      })

      const saved = await this.groups.save(group)
      if (saved.isLeft())
        return left(PermissionGroupRefusal.slugTaken(saved.value, this.i18n))

      return right(AdministrationPermissionGroupPresenter.show(group))
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/permission-groups > create][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_PERMISSION_GROUP_CREATE_ERROR',
        ),
      )
    }
  }
}
