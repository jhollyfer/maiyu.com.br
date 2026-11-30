/**
 * What never goes into the log, even if someone passes the whole object (`config/logger.ts`).
 *
 * The paths follow Pino's syntax (_doc-lib/adonisjs.md#guides/digging-deeper/logger,
 * https://docs.adonisjs.com/guides/digging-deeper/logger; Pino "Redaction",
 * https://github.com/pinojs/pino/blob/main/docs/redaction.md, "Path Syntax"): `*` is a wildcard
 * for one level, a hyphenated key goes in brackets, and there is no `**`. So every secret key is
 * listed at the root and under one, two and three levels of any key: `*.password` alone covered
 * `user.password` and let `payload.user.password` through, and `res.headers["set-cookie"]` (the
 * session tokens the sign-in and the refresh write) was not covered at all.
 *
 * Three levels reach `req.headers.cookie`, `res.headers["set-cookie"]` and a payload nested twice
 * inside what was logged. Deeper than that the net does not reach: log the identifier, never the
 * object (`_standards/backend.md` §5.5). Wildcards cost more than fixed paths (the same Pino page,
 * "Overhead"), which is acceptable on a logger that records decisions, not traffic.
 */
export default class LogRedact {
  /**
   * Explicit, so the field shows up redacted instead of vanishing: an absent field reads as "did
   * not come", not as "was hidden".
   */
  static readonly CENSOR = '[redigido]'

  /**
   * The keys that are secret or personal wherever they appear. The audit summary refuses the same
   * names (`isSecretKey`, `core/audit-changes.ts`): a trail that stored what the log hides would be
   * the leak. The same list, in the same order, as `SECRET_KEYS` of the Fastify kit's
   * `core/logger.ts`: the upstream's parity spec (`scripts/kit-secret-keys.test.mjs`) fails when one
   * gains a key the other lacks (DECISIONS.md #1062).
   */
  static readonly SECRET_KEYS = [
    'password',
    'currentPassword',
    'newPassword',
    'passwordConfirmation',
    'token',
    'accessToken',
    'refreshToken',
    'secret',
    'clientSecret',
    'apiKey',
    'api_key',
    'authorization',
    'cookie',
    'set-cookie',
    // The payment gateway's API key and webhook token (DECISIONS.md #921, #922).
    'access_token',
    'asaas-access-token',
    'cpf',
    'cnpj',
  ] as const

  /**
   * The names that are personal data or a credential in disguise, refused by the audit summary
   * (`isSensitiveKey`) at any position of a name: `userEmail`, `phone_number`, `avatarUrl`. They
   * are not Pino paths: the log keeps them (a wildcard on `name` would blank every line), so this
   * list lives beside `SECRET_KEYS` and the summary reads both, one place for "what does not
   * leave" (LGPD art. 6, III: only what the purpose needs). Matched by word (`camelCase`,
   * `snake_case`, `kebab-case`) and, for names of four letters or more, also by prefix or suffix of
   * the compact name (`useremail`, `fullname`); the short ones (`ip`, `zip`, `cep`, `url`) only as a
   * whole word, so `relationship` is not an `ip`.
   */
  static readonly PERSONAL_KEYS = [
    'email',
    'phone',
    'telefone',
    'name',
    'nome',
    'address',
    'endereco',
    'street',
    'zip',
    'cep',
    'cpf',
    'cnpj',
    'document',
    'birth',
    'token',
    'secret',
    'password',
    'receipt',
    'comprovante',
    'ip',
    // The socket address under its Node and proxy names (`remoteAddr`, `remote_addr`, `ipAddr`).
    'addr',
    // The sign-in identifier: an e-mail or a phone under another name.
    'login',
    'url',
  ] as const

  /**
   * The fields of a database driver error that carry the row's values: Postgres puts the
   * conflicting value in `detail` (`Key (email)=(fulano@...) already exists`) and the context in
   * `where`; `parameters` is the bound values some drivers attach. Pino's `err` serializer copies
   * the error's own properties, so `logger.error({ err })` in a use case's `catch` wrote the e-mail
   * or the CPF of the refused write (LGPD art. 6, III). Redacted in the log only: they are not a
   * name the audit summary refuses (`isSecretKey`), since `detail` there is ordinary data. The path
   * reaches any object of the log, not only the error: a payload's `where` is redacted too, a
   * debugging loss accepted.
   */
  static readonly DRIVER_ERROR_KEYS = ['detail', 'where', 'parameters'] as const

  /** Each redacted key as the accessor Pino reads after a prefix (brackets for the hyphenated one). */
  static readonly #ACCESSORS = [
    ...LogRedact.SECRET_KEYS,
    ...LogRedact.DRIVER_ERROR_KEYS,
  ].map((key) => LogRedact.accessorOf(key))

  /** The root and one, two and three levels of any key above the secret one. */
  static readonly #PREFIXES = ['', '*', '*.*', '*.*.*'] as const

  /** Whether `key` is one of the secret keys, by name and in any letter case. */
  static isSecretKey(key: string): boolean {
    const name = key.toLowerCase()

    return LogRedact.SECRET_KEYS.some((secret) => secret.toLowerCase() === name)
  }

  /**
   * Whether `key` must stay out of the audit trail: a secret key of the log, or one of the
   * `PERSONAL_KEYS` by word, prefix or suffix, in any letter case and naming style.
   */
  static isSensitiveKey(key: string): boolean {
    if (LogRedact.isSecretKey(key)) return true

    const words = key
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word !== '')
    const compact = words.join('')

    return LogRedact.PERSONAL_KEYS.some(
      (personal) =>
        words.includes(personal) ||
        (personal.length >= 4 &&
          (compact.startsWith(personal) || compact.endsWith(personal))),
    )
  }

  private static accessorOf(key: string): string {
    if (key.includes('-')) return `["${key}"]`

    return `.${key}`
  }

  /** The paths for `redact.paths`: a new array per call, since Pino's type is mutable. */
  static paths(): Array<string> {
    return LogRedact.#PREFIXES.flatMap((prefix) =>
      LogRedact.#ACCESSORS.map((accessor) =>
        // At the root there is no prefix, and the accessor loses its leading dot.
        `${prefix}${accessor}`.replace(/^\./, ''),
      ),
    )
  }
}
