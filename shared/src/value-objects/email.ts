import { left, right } from '../either.js'
import type { Either } from '../either.js'

export type EmailError = { readonly code: 'EMAIL_INVALID' }

/**
 * E-mail address: trimmed and lowercase at birth, so `A@x.com` and `a@x.com` are one account for the
 * sign-in, the unique column and the sessions an e-mail change revokes (`_standards/domain.md` §3).
 * The schema rule is `Rule.email()` in `validator.ts` and its VineJS pair in the backend's
 * `#core/validator`, both calling `Email.isValid`, so the rule exists in one place. Port of the
 * simple-hub and lowcodejs `shared/src/value-objects/email.ts`.
 */
export class Email {
  /** The longest address SMTP delivers (RFC 5321, §4.5.3.1.3). */
  static readonly MAX_LENGTH = 254

  /**
   * Local part, `@`, a domain label without a dot, a dot, the rest. The first domain class leaves the
   * dot out, so the engine has one place to split and a long text without a match fails in linear
   * time; `[^\s@]+\.[^\s@]+`, where both classes take the dot, backtracks in quadratic time and
   * freezes the event loop (CWE-1333).
   */
  static readonly PATTERN = /^[^\s@]+@[^\s@][^\s@.]*\.[^\s@]+$/

  private constructor(readonly value: string) {}

  static create(raw: string): Either<EmailError, Email> {
    const normalized = Email.normalize(raw)
    if (!Email.isValid(normalized)) return left({ code: 'EMAIL_INVALID' })
    return right(new Email(normalized))
  }

  // Arrow properties, like `Cpf`'s: they are passed loose (`refine(Email.isValid)`) without losing
  // the binding (typescript-eslint.io/rules/unbound-method).

  /** The stored form: no surrounding spaces, lowercase. */
  static readonly normalize = (raw: string): string => raw.trim().toLowerCase()

  /** The ceiling comes before the pattern: a pasted megabyte never reaches the regex. */
  static readonly isValid = (raw: string): boolean => {
    if (raw.length > Email.MAX_LENGTH) return false
    return Email.PATTERN.test(raw)
  }

  equals(other: Email): boolean {
    return this.value === other.value
  }
}
