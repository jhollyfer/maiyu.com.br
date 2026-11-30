import { Secret } from '@adonisjs/core/helpers'

import env from '#start/env'

/** Where a secret was found in a response, and what kind it looks like. */
export type SecretFinding = { readonly path: string; readonly reason: string }

/**
 * JWT: three base64url segments, the first starting with `eyJ` (`{"`), in linear time.
 *
 * The plain `/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/` runs the first
 * segment to the end of the string from every `eyJ` and backtracks looking for the dot: a long
 * run of `-eyJ` froze the event loop for seconds (lowcodejs `hooks/secret-leak`, "cost"). Here the
 * dotted shape is tried only at the start of a token run, and the `eyJ` is looked up inside it.
 */
class JwtShape {
  private static readonly DOTTED =
    /(?<![A-Za-z0-9_-])(?=([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10})/g

  private static readonly HEADER = /(?:^|-)eyJ[A-Za-z0-9_-]{10}/

  static test(value: string): boolean {
    for (const match of value.matchAll(JwtShape.DOTTED)) {
      if (JwtShape.HEADER.test(match[1] ?? '')) return true
    }

    return false
  }
}

/**
 * The value-side net of the leak specs (`app/core/response-leak.e2e.spec.ts`): what a secret
 * looks like whatever the key it was left under, which the key-side net (`FORBIDDEN_KEYS`) does
 * not see. A driver error echoed into a message carries the database URL with its password, a
 * proxy echoes the `Authorization` header, a raw model carries the opaque token, a config dump
 * carries the `APP_KEY`.
 *
 * Every shape is anchored on a prefix or a fixed form, never on entropy: a legitimate response
 * carries ids, slugs and presigned URLs with hex signatures (and an `AKIA...` inside
 * `X-Amz-Credential`), and a greedy pattern fails every spec and points to nothing. The server's
 * own secrets have no shape and are found by equality, from 16 characters up, so a short test
 * value does not match common text. Port of lowcodejs `hooks/secret-leak` (a production hook
 * there; in this kit, the net of the e2e suite, next to the key-side one).
 */
export class SecretLeak {
  static readonly SHAPES: Readonly<
    Record<string, { test: (value: string) => boolean }>
  > = {
    /** What `config/hash.ts` writes (argon2id, PHC string). */
    'argon2 hash': /\$argon2(?:id|i|d)\$v=\d+\$m=\d+,t=\d+,p=\d+\$/,
    'bcrypt hash': /\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/,
    'scrypt hash': /\$scrypt\$n=\d+/,
    /**
     * The opaque token of `DbAccessTokensProvider`, access or refresh: the `oat_` prefix, the
     * encoded id, a dot and the secret.
     */
    'opaque access token': /\boat_[A-Za-z0-9_-]{1,64}\.[A-Za-z0-9_-]{20,}/,
    JWT: JwtShape,
    /** An `Authorization: Bearer <token>` echoed into the body. */
    'bearer token': /\bBearer\s+[A-Za-z0-9._~+/-]{20,}/,
    /**
     * A database, queue or SMTP URL with user and password (`DATABASE_URL`, `REDIS_URL`, the text
     * of a connection error). Bounded quantifiers: without the ceiling, a scheme followed by a
     * long text without `@` costs quadratic time.
     */
    'URL with a credential':
      /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?|smtps?):\/\/[^\s:/@]{1,256}:[^\s/@]{1,256}@/,
    'private key': /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/,
  }

  /** The `start/env.ts` keys whose value is the server's own secret, found by equality. */
  static readonly SERVER_SECRET_KEYS = [
    'APP_KEY',
    'STORAGE_SECRET',
    'SMTP_PASSWORD',
    'ASAAS_API_KEY',
    'ASAAS_WEBHOOK_TOKEN',
    'WHATSAPP_CLOUD_CONFIG',
    'SEED_OWNER_PASSWORD',
    'SEED_DEMO_PASSWORD',
  ] as const

  /** Below this, a secret compared by equality would match common text. */
  static readonly MIN_LITERAL_LENGTH = 16

  /** The shortest shape above needs more; shorter strings are skipped without a test. */
  static readonly MIN_VALUE_LENGTH = 12

  /** Deep enough for any envelope; the walk is linear, the ceiling only stops a cycle. */
  static readonly MAX_DEPTH = 16

  /** The server secrets of the running environment, at least `MIN_LITERAL_LENGTH` long. */
  static serverSecrets(): ReadonlyArray<string> {
    // `string`, not the literal: a project whose `start/env.ts` left a block out has no such key.
    return SecretLeak.SERVER_SECRET_KEYS.map((key: string) =>
      SecretLeak.text(env.get(key)),
    ).filter((value) => value.length >= SecretLeak.MIN_LITERAL_LENGTH)
  }

  /**
   * Every secret-looking string of `value`, with its path. `literals` are the values the spec
   * knows are secret (the session tokens it holds, the server secrets): found by equality.
   */
  static findings(
    value: unknown,
    literals: ReadonlyArray<string> = [],
    path = '$',
    depth = 0,
  ): Array<SecretFinding> {
    if (depth > SecretLeak.MAX_DEPTH) return []

    if (typeof value === 'string') {
      const reason = SecretLeak.match(value, literals)
      if (reason === null) return []

      return [{ path, reason }]
    }

    if (Array.isArray(value))
      return value.flatMap((item: unknown, index) =>
        SecretLeak.findings(item, literals, `${path}[${index}]`, depth + 1),
      )

    if (typeof value !== 'object' || value === null) return []

    return Object.entries(value).flatMap(([key, child]) =>
      SecretLeak.findings(child, literals, `${path}.${key}`, depth + 1),
    )
  }

  /** What `value` looks like, or `null` when it is no secret. */
  static match(value: string, literals: ReadonlyArray<string>): string | null {
    if (value.length < SecretLeak.MIN_VALUE_LENGTH) return null

    for (const [reason, shape] of Object.entries(SecretLeak.SHAPES)) {
      if (shape.test(value)) return reason
    }

    const known = literals.filter(
      (literal) => literal.length >= SecretLeak.MIN_LITERAL_LENGTH,
    )
    if (known.some((literal) => value.includes(literal)))
      return 'a secret the server holds'

    return null
  }

  /** The raw text of an env value: the released `Secret`, the string, or `''`. */
  private static text(value: unknown): string {
    if (value instanceof Secret) return SecretLeak.text(value.release())
    if (typeof value === 'string') return value.trim()

    return ''
  }
}
