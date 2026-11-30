import { HttpContext } from '@adonisjs/core/http'
import type { Logger } from '@adonisjs/core/logger'
import encryption from '@adonisjs/core/services/encryption'

import LogRedact from '#core/log-redact'
import TerminalText from '#core/terminal-text'

/** The security events of the kit, each with its own stable log line. */
export type SecurityEventName =
  (typeof SecurityEvent.EVENTS)[keyof typeof SecurityEvent.EVENTS]

/**
 * What an event adds to its line: identifiers, counters, a reason code. Only scalars, so no object
 * (a user, a payload, a header bag) can be passed whole (`_standards/backend.md` §5.5).
 */
export type SecurityEventDetail = Readonly<
  Record<string, string | number | boolean | null>
>

/** Who and where the event comes from, read from the running request. */
export type SecurityEventOrigin = {
  readonly requestId: string | null
  readonly actorId: string | null
  readonly tenantId: string | null
  readonly method: string | null
  readonly route: string | null
  /** The keyed pseudonym of the address (`SecurityEvent.digest`): it correlates, it is not the address. */
  readonly sourceHash: string | null
}

/**
 * The security event on its own stable line (`_standards/backend.md` §5.5, "Evento de segurança
 * tem linha própria e estável"): `[security > <event>]` at `warn`, with the request id, the actor
 * id and the route, and never personal data. It is the line the project's alert looks for
 * (`docs/SECURITY.md`), so its format does not change per caller.
 *
 * Each event is recorded where the decision is taken, once:
 * - `sign_in_refused`: the sign-in use case, with the reason the response hides on purpose;
 * - `access_denied`: the global handler, for every 403 of a policy (bouncer) or a middleware;
 * - `origin_refused`: the origin middleware, with the reason of the refusal;
 * - `refresh_reused`: the refresh use case, when a spent refresh comes back past the grace;
 * - `rate_limited`: the global handler, the one 429 line (it was already there, DECISIONS.md #926);
 * - `password_changed`, `email_changed`, `role_changed` and `sessions_revoked`: the use case that
 *   changes the account, after its write committed, through `AccountSecurity.record`
 *   (`features/_shared.account-security.ts`, DECISIONS.md #1114). Never deduced from the route or
 *   from the response status, as lowcodejs did: only the use case knows the change happened;
 * - `permissions_changed`: the use case that changes what a group grants or the groups of an
 *   account, after its write, through `PermissionSecurity`
 *   (`features/_shared.permission-security.ts`, DECISIONS.md #1165). No session ends with it: the
 *   capability is read on every request.
 *
 * The address is personal data (LGPD art. 5º, I) and goes as a keyed pseudonym, as the Fastify
 * kit's rate-limit line does: enough to see that the attempts come from one place, not to read
 * where. A bare sha256 would not do: the IPv4 space (2^32) and a list of e-mails are enumerated in
 * minutes, so whoever reads the log would read the address back (`SecurityEvent.digest`).
 * Any detail key that `LogRedact.isSensitiveKey` names (e-mail, name, token, password...) is
 * written as `[redigido]`, so a caller that passes the login by mistake does not leak it; the
 * login itself, when the event needs it, goes as the same pseudonym (`SecurityEvent.digest`), under
 * a key no `PERSONAL_KEYS` word names (`subjectHash`). Text from the request (the refused origin)
 * is stripped of control characters and of the bidirectional controls, and cut, so a header can
 * neither write a fake line on the operator's terminal (`TerminalText`) nor reorder what the
 * operator reads (CVE-2021-42574, "Trojan Source"). Porting lowcodejs
 * `services/security-event` (SEC-6) onto the Adonis logger; the lowcodejs hook that reads every
 * response status has no pair here, because each status already has its single place.
 */
export default class SecurityEvent {
  static readonly EVENTS = {
    SIGN_IN_REFUSED: 'sign_in_refused',
    ACCESS_DENIED: 'access_denied',
    ORIGIN_REFUSED: 'origin_refused',
    REFRESH_REUSED: 'refresh_reused',
    RATE_LIMITED: 'rate_limited',
    PASSWORD_CHANGED: 'password_changed',
    EMAIL_CHANGED: 'email_changed',
    ROLE_CHANGED: 'role_changed',
    PERMISSIONS_CHANGED: 'permissions_changed',
    SESSIONS_REVOKED: 'sessions_revoked',
  } as const

  /** The width of the pseudonyms on the line (base64url, 96 bits): correlates, is not a full index. */
  static readonly HASH_LENGTH = 16

  /** The purpose of the blind index: binds the pseudonym to this log, apart from any column's index. */
  static readonly PSEUDONYM_PURPOSE = 'security-event'

  /** The Unicode bidirectional controls (U+061C, U+200E/F, U+202A–U+202E, U+2066–U+2069). */
  static readonly #BIDI_CONTROL = /\p{Bidi_Control}/gu

  /** The longest text from the request a line carries. */
  static readonly TEXT_LIMIT = 200

  /** The line of `event` on the request's logger. */
  static record(
    context: HttpContext,
    event: SecurityEventName,
    detail: SecurityEventDetail = {},
  ): void {
    SecurityEvent.write(
      context.logger,
      SecurityEvent.originOf(context),
      event,
      detail,
    )
  }

  /**
   * The line of `event` from inside a use case, on the running request. A use case run outside a
   * request (a command, a job) has no request to tell about, and writes nothing.
   */
  static recordCurrent(
    event: SecurityEventName,
    detail: SecurityEventDetail = {},
  ): void {
    const context = HttpContext.get()
    if (!context) return

    SecurityEvent.record(context, event, detail)
  }

  /** The line itself, on any logger: what `record` writes, split out for the unit spec. */
  static write(
    logger: Logger,
    origin: SecurityEventOrigin,
    event: SecurityEventName,
    detail: SecurityEventDetail = {},
  ): void {
    logger.warn(
      { ...SecurityEvent.redacted(detail), ...origin, event },
      `[security > ${event}]`,
    )
  }

  /**
   * The pseudonym of a low-entropy value (a login, an address): the prefix of its blind index, a
   * HMAC-SHA256 under a key the encryption service derives from `APP_KEY` (`config/encryption.ts`).
   * The same value gives the same pseudonym, so the attempts of one source line up, and without
   * the key no one rebuilds it from a guess. `TokenDigest` stays for the random tokens, where a
   * bare sha256 is enough (_doc-lib/adonisjs.md#guides/security/encryption,
   * https://docs.adonisjs.com/guides/security/encryption, "Searching encrypted columns").
   */
  static digest(value: string): string {
    return encryption
      .blindIndex(value, SecurityEvent.PSEUDONYM_PURPOSE)
      .slice(0, SecurityEvent.HASH_LENGTH)
  }

  /**
   * Text from the request as a line may carry it: no control character and no bidirectional
   * control, each one a `?` as `TerminalText` does, and at most `TEXT_LIMIT`.
   */
  static text(value: string | undefined): string | null {
    if (value === undefined || value === '') return null

    return TerminalText.plain(value)
      .replace(SecurityEvent.#BIDI_CONTROL, '?')
      .slice(0, SecurityEvent.TEXT_LIMIT)
  }

  /** The detail with every sensitive key redacted (`LogRedact.isSensitiveKey`). */
  static redacted(detail: SecurityEventDetail): SecurityEventDetail {
    return Object.fromEntries(
      Object.entries(detail).map(([key, value]) => {
        if (LogRedact.isSensitiveKey(key)) return [key, LogRedact.CENSOR]

        return [key, value]
      }),
    )
  }

  /**
   * Request id (`generateRequestId`), the account and tenant of the session as the audit reads
   * them (`core/audit-context.ts`: `tenantScope`), plus method, route pattern and source.
   */
  static originOf(context: HttpContext): SecurityEventOrigin {
    const address = context.request.ip()
    let sourceHash: string | null = null
    if (address) sourceHash = SecurityEvent.digest(address)

    return {
      requestId: context.request.id() ?? null,
      actorId: context.tenantScope?.accountId ?? SecurityEvent.actorOf(context),
      tenantId: context.tenantScope?.tenantId ?? null,
      method: context.request.method(),
      route: context.route?.pattern ?? null,
      sourceHash,
    }
  }

  /** The account of the session, when an auth middleware ran (`ctx.actor`). */
  private static actorOf(context: HttpContext): string | null {
    if (!('actor' in context)) return null

    return context.actor.id
  }
}
