import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  left,
  right,
  type Actor,
  type AdministrationUserGroupsResponse,
  type Either,
  type Merge,
} from '@maiyu/shared'

import { AdministrationUserGroupPresenter } from '../user-groups.presenter.ts'

import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import HTTPException from '#exceptions/http.exception'
import { PermissionGroupRefusal } from '#features/_shared.permission-group-refusal'
import { PermissionSecurity } from '#features/_shared.permission-security'
import { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { UserRepository } from '#repositories/user/user.repository'
import type { AdministrationUserGroupSavePayload } from '#validators/administration/user-groups.validator'

type Payload = Merge<AdministrationUserGroupSavePayload, { actor: Actor }>
type Response = Either<HTTPException, AdministrationUserGroupsResponse>

/**
 * The groups of one live account, replaced by the set the screen sends (DECISIONS.md #1165). An
 * empty set takes the account out of every live group.
 *
 * The rule is the entity's (`PermissionGroup.assignableBy`), asked here over the rows this unit of
 * work reads under the lock every permission change takes (`lockForChange`, DECISIONS.md #1169,
 * #1170): a concurrent change, of this session or of another manager, waits and is judged over
 * what this one left. Every group that enters or leaves is within the session's grant ceiling, read from
 * its groups under the lock, and on its own account the session keeps its management. The
 * `403`s are the ones of `PermissionGroupPolicy`, code and key. An id of no live group is the `404`
 * of the group and nothing changes: a set is all or nothing.
 *
 * No session is revoked: the account's capability is read on every request, so the new groups hold
 * at its next one, and `permissions_changed` is the line that tells it happened.
 */
@inject()
export default class AdministrationUserGroupSaveUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly groups: PermissionGroupRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly i18n: I18n,
  ) {}

  async execute({ actor, params, groupIds }: Payload): Promise<Response> {
    try {
      const wanted = [...new Set(groupIds)]
      const written = await this.unitOfWork.run<
        HTTPException,
        { readonly changed: boolean; readonly held: PermissionGroup[] }
      >(async () => {
        await this.groups.lockForChange()
        const user = await this.users.findById(params.id)
        if (!user)
          return left(
            HTTPException.NotFound(
              this.i18n.t('users.not_found'),
              'ADMINISTRATION_USER_NOT_FOUND',
            ),
          )

        const next = await this.groups.findManyWritable(wanted)
        if (next.length !== wanted.length)
          return left(
            HTTPException.NotFound(
              this.i18n.t('groups.not_found'),
              'ADMINISTRATION_PERMISSION_GROUP_NOT_FOUND',
            ),
          )

        const current = await this.groups.heldBy(user.id)
        const manager = PermissionGroup.capability(
          actor,
          await this.groups.heldBy(actor.id),
        )
        const allowed = PermissionGroup.assignableBy(manager, {
          userId: user.id,
          current,
          next,
        })
        if (allowed.isLeft())
          return left(PermissionGroupRefusal.refused(allowed.value, this.i18n))

        await this.groups.assign(user.id, next)
        const held = await this.groups.heldBy(user.id)

        return right({
          changed:
            current.map((group) => group.id).join() !==
            held.map((group) => group.id).join(),
          held,
        })
      })
      if (written.isLeft()) return left(written.value)

      if (written.value.changed) PermissionSecurity.account(params.id)

      return right(AdministrationUserGroupPresenter.list(written.value.held))
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/user-groups > save][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_USER_GROUP_SAVE_ERROR',
        ),
      )
    }
  }
}
