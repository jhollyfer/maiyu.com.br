import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  left,
  right,
  type Actor,
  type AdministrationPermissionGroupResponse,
  type Either,
  type Merge,
} from '@maiyu/shared'

import { AdministrationPermissionGroupPresenter } from '../permission-groups.presenter.ts'

import { SignUpGroupConfig } from '#database/data/permission-groups'
import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import HTTPException from '#exceptions/http.exception'
import { PermissionGroupRefusal } from '#features/_shared.permission-group-refusal'
import { PermissionSecurity } from '#features/_shared.permission-security'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { ClockContract } from '#services/clock/clock.contract'
import type { AdministrationPermissionGroupUpdatePayload } from '#validators/administration/permission-groups.validator'

type Payload = Merge<
  AdministrationPermissionGroupUpdatePayload,
  { actor: Actor }
>
type Response = Either<HTTPException, AdministrationPermissionGroupResponse>
type Written = { readonly group: PermissionGroup; readonly changed: boolean }

/**
 * The edit of a live group (DECISIONS.md #1165): the name, the description and the permissions,
 * never the slug. A group in the trash is the `404`: it is restored first.
 *
 * `PermissionGroupPolicy.update` already answered in the controller, over a read without a lock.
 * The use case takes the lock every permission change takes (`lockForChange`), reads the session's
 * groups and the group again, and asks the same rule of the entity over them, in the unit of work
 * that writes (DECISIONS.md #1169, #1170). Two edits of the same session at once, each clearing one
 * of the two groups that give it the management, are judged one after the other, and the second is
 * the `403` of the self-lock. Two managers that clear each other's group at once are too: the
 * second no longer holds what the group grants, and is the `403` of the grant ceiling, so one of
 * them keeps the management. The `403`s are the policy's, code and key.
 *
 * The new permissions hold for every account of the group at its next request, with the same
 * session: nothing is revoked, and `permissions_changed` is the line that tells it happened. What
 * the seed granted by default is not touched, so a permission taken away here stays away at the
 * next deploy.
 */
@inject()
export default class AdministrationPermissionGroupUpdateUseCase {
  constructor(
    private readonly groups: PermissionGroupRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: ClockContract,
    private readonly signUp: SignUpGroupConfig,
    private readonly i18n: I18n,
  ) {}

  async execute({ actor, params, ...payload }: Payload): Promise<Response> {
    try {
      const edit = {
        name: payload.name,
        description: payload.description ?? null,
        permissions: payload.permissions,
      }
      const written = await this.unitOfWork.run<HTTPException, Written>(
        async () => {
          await this.groups.lockForChange()
          const held = await this.groups.heldBy(actor.id)
          const group = await this.groups.findById(params.id)
          if (!group)
            return left(
              HTTPException.NotFound(
                this.i18n.t('groups.not_found'),
                'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
              ),
            )

          const allowed = group.editableBy(
            PermissionGroup.capability(actor, held),
            edit,
            held,
            this.signUp.slug,
          )
          if (allowed.isLeft())
            return left(
              PermissionGroupRefusal.refused(allowed.value, this.i18n),
            )

          const before = group.snapshot().permissions
          group.edit(edit, this.clock.now().toJSDate())
          const saved = await this.groups.save(group)
          // The slug does not change in an edit, so the only fact of `save` cannot happen: a defect.
          if (saved.isLeft()) return left(this.failure(saved.value))

          return right({
            group,
            changed: before.join() !== group.snapshot().permissions.join(),
          })
        },
      )
      if (written.isLeft()) return left(written.value)

      if (written.value.changed)
        PermissionSecurity.group(
          written.value.group.id,
          PermissionSecurity.REASONS.GROUP_EDITED,
        )

      return right(
        AdministrationPermissionGroupPresenter.show(written.value.group),
      )
    } catch (error) {
      return left(this.failure(error))
    }
  }

  private failure(cause: unknown): HTTPException {
    HttpContext.getOrFail().logger.error(
      { err: cause },
      '[administration/permission-groups > update][error]',
    )

    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'ADMINISTRATION_PERMISSION_GROUP_UPDATE_ERROR',
    )
  }
}
