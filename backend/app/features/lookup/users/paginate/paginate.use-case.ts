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
  type LookupUserResponse,
  type Merge,
  type Paginated,
} from '@maiyu/shared'

import HTTPException from '#exceptions/http.exception'
import { UserRepository } from '#repositories/user/user.repository'
import type { LookupUserPaginatePayload } from '#validators/lookup/users.validator'

type Payload = Merge<LookupUserPaginatePayload, { actor: Actor }>
type Response = Either<HTTPException, Paginated<LookupUserResponse>>

/**
 * The account picker (DECISIONS.md #954): who a form may assign, mention or choose. It asks for a
 * session and no management permission, so its surface is narrow by construction:
 *
 * - only the live, active members of the tenant the session works in. A session with no tenant (the
 *   end customer, the platform's staff) gets an empty page: fail-closed, never "every account";
 * - only `id` and `name`, and the search reads the name only: one by e-mail would let a session
 *   probe which addresses have an account, even without returning them.
 *
 * The staff's listing, with the contact, the role and the status, is `GET /administration/users`.
 */
@inject()
export default class LookupUserPaginateUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly i18n: I18n,
  ) {}

  async execute({ actor, ...payload }: Payload): Promise<Response> {
    try {
      return right(
        await this.users.lookup({
          tenantId: actor.tenant?.id ?? null,
          page: payload.page ?? PAGINATION.PAGE,
          perPage: payload.perPage ?? PAGINATION.PER_PAGE,
          search: payload.search,
          direction: SORT_DIRECTION.ASC,
        }),
      )
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[lookup/users > paginate][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'LOOKUP_USER_PAGINATE_ERROR',
        ),
      )
    }
  }
}
