import SecurityEvent, { type SecurityEventName } from '#core/security-event'
import { SessionFields, type SessionField } from '#core/session-fields'
import type { UserProps } from '#domain/user/user.entity'

/** The account as it was stored and as the use case saved it. */
export type AccountChange = {
  readonly stored: Readonly<UserProps>
  readonly saved: Readonly<UserProps>
}

/**
 * The security lines of a change in an account (`_standards/backend.md` §5.5, DECISIONS.md #1114):
 * the password, the e-mail and the role each have their own event, and `sessions_revoked` is the
 * fact that every session of the account ended, with the reasons. The use case that changes the
 * account calls `record` once, after its write committed and only on the branch that won, with
 * the account before and after: the line is written by who knows the change happened, never
 * deduced from the route (lowcodejs read the response status of `PUT /users/:id`, mapa 04 §4.5).
 *
 * The reasons are the ones `UserRepository.save` ends the sessions for (`SessionFields.ALL` and
 * the trash). `record` never throws: the line is written after the change is saved. The line carries the id of the changed account
 * (`userId`) and, for the role, both roles; never the address, the phone or the name. Who did it is
 * the `actorId` every security line already has.
 */
export class AccountSecurity {
  /** The reason code of each session field, as `sessions_revoked` writes it. */
  static readonly REASONS = {
    password: 'password_changed',
    platformRole: 'role_changed',
    email: 'email_changed',
    phone: 'phone_changed',
    status: 'status_changed',
  } as const satisfies Record<SessionField, string>

  /** One line per credential that changed, and one for the sessions the change ended. */
  static record(change: AccountChange): void {
    try {
      AccountSecurity.write(change)
    } catch {
      // The account already changed and the write committed: a logger that throws must neither
      // turn the answer into a 500 nor hide the change. There is no other place to say it.
    }
  }

  private static write(change: AccountChange): void {
    const { stored, saved } = change
    const reasons = AccountSecurity.reasons(change)

    if (stored.password !== saved.password)
      AccountSecurity.line(SecurityEvent.EVENTS.PASSWORD_CHANGED, saved)
    if (stored.email !== saved.email)
      AccountSecurity.line(SecurityEvent.EVENTS.EMAIL_CHANGED, saved)
    if (stored.platformRole !== saved.platformRole)
      SecurityEvent.recordCurrent(SecurityEvent.EVENTS.ROLE_CHANGED, {
        userId: saved.id,
        from: stored.platformRole,
        to: saved.platformRole,
      })
    if (reasons.length > 0)
      SecurityEvent.recordCurrent(SecurityEvent.EVENTS.SESSIONS_REVOKED, {
        userId: saved.id,
        reasons: reasons.join(','),
      })
  }

  /**
   * Why the write ended the sessions, in the order of `SessionFields.ALL` and then the trash; empty
   * when it did not. The fields are the repository's own list, so the line and the revocation
   * never disagree.
   */
  static reasons({ stored, saved }: AccountChange): ReadonlyArray<string> {
    const reasons: Array<string> = SessionFields.changed(stored, saved).map(
      (field) => AccountSecurity.REASONS[field],
    )
    const archived =
      stored.deletedAt?.getTime() !== saved.deletedAt?.getTime() &&
      saved.deletedAt !== null
    if (archived) reasons.push('archived')

    return reasons
  }

  private static line(
    event: SecurityEventName,
    saved: Readonly<UserProps>,
  ): void {
    SecurityEvent.recordCurrent(event, { userId: saved.id })
  }
}
