/** A field of the account a session was granted on. */
export type SessionField = (typeof SessionFields.ALL)[number]

/** The account as the comparison reads it: only the session fields, whatever else it has. */
export type SessionSnapshot = Readonly<Record<SessionField, unknown>>

/**
 * What a session was granted on: changing any of these ends every session of the account, in the
 * same transaction as the write (`_standards/backend.md` §4.2). One list, read by the repository
 * that revokes (`UserRepository.endsSessions`) and by the security line that says why
 * (`features/_shared.account-security.ts`, DECISIONS.md #1114). The tenant membership has the same
 * rule, in `TenantRepository.saveMember` and `removeMember`.
 */
export class SessionFields {
  static readonly ALL = [
    'password',
    'platformRole',
    'email',
    'phone',
    'status',
  ] as const

  /** The session fields that differ between the stored account and the next one, in `ALL` order. */
  static changed(
    stored: SessionSnapshot,
    next: SessionSnapshot,
  ): ReadonlyArray<SessionField> {
    return SessionFields.ALL.filter((field) => stored[field] !== next[field])
  }
}
