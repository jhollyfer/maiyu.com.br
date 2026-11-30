import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import {
  TRASHED_MODE,
  left,
  right,
  type Actor,
  type AdministrationUserResponse,
  type Either,
  type Merge,
  type PlatformRole,
} from '@maiyu/shared'

import { AdministrationUserRefusal } from '../_shared.user-refusal.ts'
import { AdministrationUserPresenter } from '../users.presenter.ts'

import { User } from '#domain/user/user.entity'
import type { UserError } from '#domain/user/user.errors'
import HTTPException from '#exceptions/http.exception'
import { UserRepository } from '#repositories/user/user.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { IdGeneratorContract } from '#services/id-generator/id-generator.contract'
import type { AdministrationUserCreatePayload } from '#validators/administration/users.validator'

/** `platformRole` already resolved by the controller, the role it authorized. */
type Payload = Merge<
  AdministrationUserCreatePayload,
  { actor: Actor; platformRole: PlatformRole }
>
type Response = Either<HTTPException, AdministrationUserResponse>

/**
 * Registers an account by the platform's staff (DECISIONS.md #953). The server decides the role:
 * the controller resolves it (absent is `USER`) and refuses (`UserPolicy.create`) a role the session
 * may not grant. The password enters in plain text and the repository hashes it on `save`.
 *
 * The e-mail and the phone are `unique` for the whole table and the trash is logical: the archived
 * account that holds the typed e-mail (or, with no e-mail, the typed phone) comes back (`User.revive`, `_standards/backend.md` §4.8), with its `id` and
 * `createdAt`, when the session outranks it. Coming back writes a new password, so the repository
 * ends the sessions the account had, in the same transaction as the write. A contact of a live
 * account, or of an archived one the session does not outrank, is the `409` at the field.
 */
@inject()
export default class AdministrationUserCreateUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly ids: IdGeneratorContract,
    private readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {}

  async execute({
    actor,
    platformRole,
    ...payload
  }: Payload): Promise<Response> {
    try {
      const now = this.clock.now().toJSDate()
      const archived = await this.archivedByContact(
        payload.email,
        payload.phone,
      )

      let user: User
      if (archived && archived.manageableBy(actor)) {
        const revived = archived.revive(
          {
            name: payload.name,
            phone: payload.phone,
            password: payload.password,
            platformRole,
          },
          now,
        )
        if (revived.isLeft())
          return left(
            AdministrationUserRefusal.http(
              this.taken(payload.email),
              this.i18n,
            ),
          )
        user = revived.value
      } else {
        const born = User.create({
          id: this.ids.uuid(),
          name: payload.name,
          email: payload.email ?? null,
          phone: payload.phone ?? null,
          password: payload.password,
          platformRole,
          now,
        })
        if (born.isLeft())
          return left(AdministrationUserRefusal.http(born.value, this.i18n))
        user = born.value
      }

      const saved = await this.users.save(user)
      if (saved.isLeft())
        return left(AdministrationUserRefusal.http(saved.value, this.i18n))

      return right(AdministrationUserPresenter.show(user))
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[administration/users > create][error]',
      )

      return left(
        HTTPException.InternalServerError(
          this.i18n.t('errors.internal'),
          'ADMINISTRATION_USER_CREATE_ERROR',
        ),
      )
    }
  }

  /** The contact the revived account was found by, as the fact of a contact already taken. */
  private taken(email: string | undefined): UserError {
    if (email !== undefined) return { code: 'USER_EMAIL_TAKEN' }

    return { code: 'USER_PHONE_TAKEN' }
  }

  /**
   * The archived account a registration may bring back: the one that holds the e-mail, or, with no
   * e-mail typed, the phone-only account that holds the phone. Both are `unique` for the
   * whole table, trash included. Another archived account that holds the other contact is the `409`
   * at that field, from `save`.
   */
  private async archivedByContact(
    email: string | undefined,
    phone: string | undefined,
  ): Promise<User | null> {
    if (email !== undefined)
      return this.users.findByEmail(email, TRASHED_MODE.ONLY)
    if (phone === undefined) return null

    // Only an account that signs in by phone alone comes back by its phone: one with an e-mail would
    // keep an address nobody typed now, under a new password. That one stays archived, and its
    // number is the `409` at `phone`, from `save`.
    const archived = await this.users.findByPhone(phone, TRASHED_MODE.ONLY)
    if (archived?.snapshot().email !== null) return null

    return archived
  }
}
