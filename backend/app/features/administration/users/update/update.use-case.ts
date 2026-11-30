import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  left,
  right,
  type Actor,
  type AdministrationUserResponse,
  type Either,
  type Merge,
} from '@maiyu/shared'

import { AdministrationUserRefusal } from '../_shared.user-refusal.ts'
import { AdministrationUserPresenter } from '../users.presenter.ts'

import type { User, UserProps } from '#domain/user/user.entity'
import HTTPException from '#exceptions/http.exception'
import { AccountSecurity } from '#features/_shared.account-security'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { UserRepository } from '#repositories/user/user.repository'
import { ClockContract } from '#services/clock/clock.contract'
import type { AdministrationUserUpdatePayload } from '#validators/administration/users.validator'

type Payload = Merge<AdministrationUserUpdatePayload, { actor: Actor }>
type Response = Either<HTTPException, AdministrationUserResponse>
type Patch = Omit<Payload, 'actor' | 'params'>

/** The account the unit of work saved, and how it was stored before the edit. */
type Written = { readonly user: User; readonly stored: Readonly<UserProps> }

/**
 * The staff's edit of a live account (DECISIONS.md #953): the name, the e-mail, the phone, the role
 * and the status; an absent field is left alone. The e-mail changes here without a token: the staff
 * fixes the address the owner cannot reach (`ProfileRefusal.emailChangeUnavailable`).
 *
 * `UserPolicy.update` already answered in the controller, over a read without a lock. The use case
 * reads the row again locked (`findForCredentialChange`, in the unit of work) and asks the same rule
 * (`User.administrableBy`) over it: a role promoted between the two reads, or a second edit running
 * at the same time, does not slip past the check. The `403`s are the policy's, code and key.
 *
 * Changing the e-mail, the phone, the role or the status ends every session of the account in the
 * same transaction as the write (`UserRepository.save`): a cookie from before the change stops at the
 * next request. An e-mail or phone of another account, trash included, is the `409` at the field.
 */
@inject()
export default class AdministrationUserUpdateUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {}

  async execute({ actor, params, ...patch }: Payload): Promise<Response> {
    const written = await this.write(actor, params.id, patch)
    if (written.isLeft()) return left(written.value)

    // After the unit of work committed and outside the `try`: the role, the e-mail and the sessions
    // the edit ended. `record` never throws, so the line cannot turn a saved edit into a 500.
    const { user, stored } = written.value
    AccountSecurity.record({ stored, saved: user.snapshot() })

    return right(AdministrationUserPresenter.show(user))
  }

  private async write(
    actor: Actor,
    id: string,
    patch: Patch,
  ): Promise<Either<HTTPException, Written>> {
    try {
      return await this.unitOfWork.run<HTTPException, Written>(async () => {
        const user = await this.users.findForCredentialChange(id)
        if (!user)
          return left(
            HTTPException.NotFound(
              this.i18n.t('users.not_found'),
              'ADMINISTRATION_USER_NOT_FOUND',
            ),
          )

        const allowed = user.administrableBy(actor, patch)
        if (allowed.isLeft())
          return left(
            AdministrationUserRefusal.refused(allowed.value, this.i18n),
          )

        const stored = user.snapshot()
        user.administer(patch, this.clock.now().toJSDate())
        const saved = await this.users.save(user)
        if (saved.isLeft())
          return left(AdministrationUserRefusal.http(saved.value, this.i18n))

        return right({ user, stored })
      })
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/users > update][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_USER_UPDATE_ERROR',
        ),
      )
    }
  }
}
