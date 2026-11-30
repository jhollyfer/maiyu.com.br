import { inject } from '@adonisjs/core'
import { HttpContext } from '@adonisjs/core/http'
import { I18n } from '@adonisjs/i18n'

import { left, right, type Either } from '@maiyu/shared'

import SecurityEvent from '#core/security-event'
import HTTPException from '#exceptions/http.exception'
import {
  SessionRepository,
  type ReuseMark,
  type SessionTokens,
} from '#repositories/session/session.repository'
import { UnitOfWork } from '#repositories/unit-of-work/unit-of-work'
import { UserRepository } from '#repositories/user/user.repository'
import { ClockContract } from '#services/clock/clock.contract'

type Payload = {
  readonly refreshToken?: string
}

type Response = Either<HTTPException, SessionTokens>

/**
 * Swaps the used refresh for a new pair (rotation): the used one dies here, and a used one
 * that comes back drops every session of the account (reuse detection, RFC 6819,
 * `DECISIONS.md` #363). Two simultaneous refreshes with the same token are not reuse: one
 * wins, the other gets 401 and the family stays (`_standards/backend.md` §4.10).
 */
@inject()
export default class AuthenticationSessionRefreshUseCase {
  /**
   * How long after the rotation the spent refresh still comes back as a race, not as theft.
   *
   * The refresh cookie is per origin, not per tab: two tabs whose access expired renew at once
   * and both present the same refresh. When the second arrives after the first committed, the row
   * is already gone and only the mark is left; read as reuse, it dropped every session of the
   * account in a flow where nobody did anything wrong (lowcodejs `refresh-reuse-grace.unit.spec.ts`,
   * DECISIONS.md #881). Inside the window the late tab gets the same 401 as the loser of the
   * parallel race, and the family stays; the browser already holds the winner's pair. A copy
   * presented inside the window earns no pair either; past it, it drops the family as before.
   *
   * The accepted risk is the order: the window cannot tell which side rotated first. If a thief
   * rotates the stolen refresh first and the owner presents the old one within the window, it
   * reads as a race and nothing is revoked, so the thief keeps the family until the refresh
   * expires or the owner changes the password; without the window that return revoked it. Telling
   * the two apart needs who presented each token (user agent, IP), which the token row does not
   * keep (DECISIONS.md #881).
   */
  static readonly REUSE_GRACE_SECONDS = 10

  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: ClockContract,
    private readonly i18n: I18n,
  ) {}

  async execute(payload: Payload): Promise<Response> {
    if (!payload.refreshToken) {
      return left(
        HTTPException.Unauthorized(
          this.i18n.t('sessions.missing'),
          'AUTHENTICATION_REQUIRED',
        ),
      )
    }

    // The global `try` starts before the first trip to the database (_standards/backend.md §4.2).
    try {
      const grant = await this.sessions.readRefresh(payload.refreshToken)

      if (!grant) {
        // A consumed refresh that comes back is reuse: someone holds a copy of it, so every
        // session of the account goes, the pair issued from it included. The mark is read
        // only after the live row is gone: the `DELETE` and the mark commit together, so a
        // rotation that committed between the two reads is never missed.
        const mark = await this.sessions.findReused(payload.refreshToken)

        // One `DELETE`, atomic on its own: no unit of work to hold.
        if (mark && !this.isRace(mark)) {
          await this.sessions.revokeAll(mark.userId)

          // Someone holds a copy of a spent refresh: the one line the alert needs to see.
          SecurityEvent.recordCurrent(SecurityEvent.EVENTS.REFRESH_REUSED, {
            userId: mark.userId,
          })
        }

        return left(this.invalid())
      }

      // The same question as the guard, not just reading the account: refreshing without the
      // filter would extend in writing a session that was already ended.
      const user = await this.users.findById(grant.userId)

      if (!user || !user.canSignIn()) return left(this.invalid())

      // Consume, mark and issue share one unit of work (`_standards/domain.md` §6) on one
      // connection, so the row lock lasts until the new pair is committed and a parallel
      // request with the same token only learns it lost after that. Losing the `DELETE` is
      // not reuse: the token was live when read, the winner holds the new pair, and dropping
      // the family would end the session the winner just rotated (`_standards/backend.md`
      // §4.10, "um ganha, o outro recebe 401").
      return await this.unitOfWork.run(async (): Promise<Response> => {
        if (!(await this.sessions.consume(grant, this.clock.now())))
          return left(this.invalid())

        const tokens = await this.sessions.issue(user.id)
        if (!tokens) return left(this.internal())

        return right(tokens)
      })
    } catch (error) {
      HttpContext.getOrFail().logger.error(
        { err: error },
        '[authentication/sessions > refresh][error]',
      )

      return left(this.internal())
    }
  }

  /** The spent refresh came back inside the grace: the other tab of the same renewal. */
  private isRace(mark: ReuseMark): boolean {
    const elapsed = this.clock.now().diff(mark.consumedAt, 'seconds').seconds

    return (
      elapsed >= 0 &&
      elapsed <= AuthenticationSessionRefreshUseCase.REUSE_GRACE_SECONDS
    )
  }

  /** The same 401 for garbage, expired, revoked and reused: the answer does not tell them apart. */
  private invalid(): HTTPException {
    return HTTPException.Unauthorized(
      this.i18n.t('sessions.invalid'),
      'AUTHENTICATION_REQUIRED',
    )
  }

  private internal(): HTTPException {
    return HTTPException.InternalServerError(
      this.i18n.t('errors.internal'),
      'AUTHENTICATION_SESSION_REFRESH_ERROR',
    )
  }
}
