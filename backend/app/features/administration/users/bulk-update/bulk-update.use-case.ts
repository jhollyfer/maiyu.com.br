import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  left,
  right,
  type Actor,
  type AdministrationUserBulkUpdateResponse,
  type Either,
  type Merge,
} from '@maiyu/shared'

import type { User } from '#domain/user/user.entity'
import type { UserError } from '#domain/user/user.errors'
import HTTPException from '#exceptions/http.exception'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { UserRepository } from '#repositories/user/user.repository'
import { ClockContract } from '#services/clock/clock.contract'
import type { AdministrationUserBulkUpdatePayload } from '#validators/administration/users.validator'

type Payload = Merge<AdministrationUserBulkUpdatePayload, { actor: Actor }>
type Response = Either<HTTPException, AdministrationUserBulkUpdateResponse>

/**
 * The status of many accounts at once (DECISIONS.md #955). A batch never refuses as a whole: it
 * skips, one by one, what the single `update` would refuse (`User.manageableBy`, the same rule as
 * `UserPolicy`), so "select all" never locks the session's own account nor touches an account whose
 * role the session does not outrank. An id of no live account and an account already in that status
 * are skipped too; `modified` counts only what changed.
 *
 * Every write goes in one unit of work (`_standards/domain.md` §6): the status and the end of each
 * account's sessions (`UserRepository.save`) commit together or not at all.
 */
@inject()
export default class AdministrationUserBulkUpdateUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {}

  async execute({ actor, ids, status }: Payload): Promise<Response> {
    try {
      const now = this.clock.now().toJSDate()
      const targets = (await this.users.findManyWritable([...new Set(ids)]))
        .filter((user) => !user.isSelf(actor) && user.manageableBy(actor))
        .filter((user) => user.snapshot().status !== status)

      const written = await this.unitOfWork.run<UserError, ReadonlyArray<User>>(
        async () => {
          for (const user of targets) {
            user.administer({ status }, now)
            const saved = await this.users.save(user)
            if (saved.isLeft()) return left(saved.value)
          }

          return right(targets)
        },
      )
      if (written.isLeft()) return left(this.failure(written.value))

      return right({ modified: written.value.length })
    } catch (error) {
      return left(this.failure(error))
    }
  }

  private failure(cause: unknown): HTTPException {
    HttpContext.getOrFail().logger.error(
      { err: cause },
      '[administration/users > bulk-update][error]',
    )

    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'ADMINISTRATION_USER_BULK_UPDATE_ERROR',
    )
  }
}
