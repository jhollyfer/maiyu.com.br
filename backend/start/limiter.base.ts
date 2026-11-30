import { isIPv4, isIPv6 } from 'node:net'

import type { HttpContext } from '@adonisjs/core/http'
import type { errors } from '@adonisjs/limiter'
import limiter from '@adonisjs/limiter/services/main'

import { LoginIdentity } from '@maiyu/shared'

import { SESSION_TOKEN } from '#config/session-token'
import { Credential } from '#core/credential'
import { TokenDigest } from '#core/token-digest'
import { UserRepository } from '#repositories/user/user.repository'

/** What the limiter answers when the ceiling is reached: the 429 the framework renders. */
type Throttled = InstanceType<typeof errors.E_TOO_MANY_REQUESTS>

/**
 * The house rate limits (DECISIONS.md #130, backend.md §4.10), the same in every project.
 *
 * A project does not edit this file: its own policies (contact form, checkout, export,
 * report lookup) live in `start/limiter.ts`, and a route imports each policy from the file
 * that declares it. A route without a session counts by IP, which is only the client's real
 * address with `TRUSTED_PROXIES` set (`core/trusted-proxies.ts`); a route with a session
 * counts by actor (_doc-lib/adonisjs.md#guides/security/rate-limiting,
 * https://docs.adonisjs.com/guides/security/rate-limiting).
 */

/**
 * The keys that are not the IP, testable without a database or an HTTP context.
 *
 * Every value from the request enters the key hashed: `rate_limits` (or Redis) and the
 * throttle log would otherwise hold e-mails and live refresh tokens in clear text.
 */
export class LimiterKey {
  /**
   * The sign-in account, by the normalized login (e-mail or phone, DECISIONS.md #396), so case,
   * spacing and the phone mask do not open new buckets. `null` without a usable login: inventing
   * a key would put every malformed request in one bucket, and twenty of them would lock the
   * sign-in of someone else.
   */
  static account(login: unknown): string | null {
    if (typeof login !== 'string') return null

    const normalized = LoginIdentity.of(login).value

    if (normalized.length === 0) return null

    return `signin:${TokenDigest.of(normalized)}`
  }

  /**
   * The sign-in account by the account's own id, once the login names one: an account with an
   * e-mail and a phone is one bucket, not one per identity (DECISIONS.md #409).
   */
  static accountOf(userId: string): string {
    return `signin-user:${userId}`
  }

  /**
   * The bucket a password check of the session's own account spends (DECISIONS.md #989): the one the
   * sign-in lands on for that account, under the sign-in policy name (the limiter keys a throttle
   * `<name>_<key>`), so a miss here and a sign-in try drain one counter. The account is the session's,
   * never one the body names.
   */
  static passwordCheck(userId: string): string {
    return `signInAccount_${LimiterKey.accountOf(userId)}`
  }

  /**
   * The second level of key: when the login names an account, the bucket is the account's id, so
   * its e-mail and its phone share it. A login that names nobody keeps the digest of the text.
   */
  static async accountBucket(
    context: HttpContext,
    login: string,
    fallback: string,
  ): Promise<string> {
    const identity = LoginIdentity.of(login)
    const users = await context.containerResolver.make(UserRepository)
    const finders = {
      email: (value: string) => users.findByEmail(value),
      phone: (value: string) => users.findByPhone(value),
    }
    const user = await finders[identity.kind](identity.value)

    return (user && LimiterKey.accountOf(user.id)) || fallback
  }

  /**
   * The refresh token itself, not the IP: the frontend SSR renews every session from the
   * same address, and a per-IP ceiling would lock renewal for everyone at once.
   */
  static refresh(token: unknown): string | null {
    if (typeof token !== 'string' || token.length === 0) return null

    return `refresh:${TokenDigest.of(token)}`
  }

  /** The session user in a per-actor policy; the scope keeps one user's quotas apart. */
  static user(
    scope: string,
    user: { readonly id: string | number } | undefined,
  ): string | null {
    if (!user) return null

    return `${scope}:${user.id}`
  }

  /**
   * A public credential (a class code, an invite token, a protocol), by the hash of its locator (the
   * code, or the first half of a token: never the secret), with the kind in front so a code and a
   * token never share a bucket (DECISIONS.md #583). Normalized like the middleware reads it, so case
   * and spacing open no new bucket. `null` without a usable value: inventing a key would put every
   * malformed request in one bucket.
   */
  static credential(kind: string, locator: unknown): string | null {
    if (typeof locator !== 'string') return null

    const normalized = Credential.normalize(locator)

    if (normalized.length === 0) return null

    return `credential:${kind}:${TokenDigest.of(normalized)}`
  }

  /**
   * The bucket of a client address: IPv4 as is, IPv4-mapped IPv6 as its IPv4, and IPv6 by its
   * /64. A home line or a VPS gets a whole /64, and the limiter's own default key
   * (`ip_${request.ip()}`) counts each address apart: rotating the last 64 bits gave every
   * try a fresh bucket and escaped the sign-in, sign-up and credential ceilings. The /64 is
   * the same grouping `@fastify/rate-limit` applies by default (`ipv6Subnet`), so both kits
   * count alike (_doc-lib/adonisjs.md#guides/security/rate-limiting,
   * https://docs.adonisjs.com/guides/security/rate-limiting, `usingKey`).
   */
  static ip(address: string): string {
    return `ip_${LimiterKey.subnet(address)}`
  }

  /** The bucket of the request's address (`request.ip()`, behind `TRUSTED_PROXIES`). */
  static ipOf(context: HttpContext): string {
    return LimiterKey.ip(context.request.ip())
  }

  private static subnet(address: string): string {
    const bare = address.split('%')[0] ?? address
    if (!isIPv6(bare)) return bare

    const groups = LimiterKey.groups(bare)
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0] = groups
    if (a === 0 && b === 0 && c === 0 && d === 0 && e === 0 && f === 0xffff) {
      return `${g >> 8}.${g & 0xff}.${h >> 8}.${h & 0xff}`
    }

    return `${[a, b, c, d].map((group) => group.toString(16)).join(':')}::/64`
  }

  /** The eight 16-bit groups of a valid IPv6 address, `::` and a dotted IPv4 tail expanded. */
  private static groups(address: string): number[] {
    const parts = address.split(':')
    const last = parts.at(-1) ?? ''
    if (isIPv4(last)) {
      const octets = last.split('.').map(Number)
      const [o1 = 0, o2 = 0, o3 = 0, o4 = 0] = octets
      parts.splice(
        -1,
        1,
        ((o1 << 8) | o2).toString(16),
        ((o3 << 8) | o4).toString(16),
      )
    }

    const gap = parts.indexOf('')
    const filled = parts.filter((part) => part !== '')
    if (gap !== -1)
      filled.splice(gap, 0, ...Array<string>(8 - filled.length).fill('0'))

    return filled.map((part) => Number.parseInt(part, 16))
  }
}

/**
 * The sign-in door, by IP. `blockFor` turns the ceiling into a cost: without it the window
 * expires and the attacker tries five more times every minute, forever.
 */
export const signInThrottle = limiter.define('signIn', function (context) {
  return limiter
    .allowRequests(5)
    .every('1 minute')
    .blockFor('10 mins')
    .usingKey(LimiterKey.ipOf(context))
})

/** A missed password check, thrown inside `penalize` only so the limiter counts it. */
class PasswordMiss extends Error {}

/** What `limiter.define` accepts back, named because the builder may not be `async` and return `null`. */
type ThrottlePolicy = ReturnType<typeof limiter.allowRequests>

/**
 * The same door, by account. A second policy and not an `ip:login` key: the joint key
 * would give each IP five attempts per account, making enumeration cheaper. Looser than
 * the IP one because this is the ceiling a person who forgot the password runs into.
 */
export const signInAccountThrottle = limiter.define(
  'signInAccount',
  function (context): Promise<ThrottlePolicy> | null {
    // Read before the validator runs, hence the normalization inside the key.
    const login: unknown = context.request.input('login')
    const key = LimiterKey.account(login)

    if (!key) return null

    // `null` must come back synchronously (no limit); only the bucket lookup is async.
    const policy = async () =>
      ThrottleRule.signInAccount(
        await LimiterKey.accountBucket(context, String(login), key),
      )
    return policy()
  },
)

/**
 * The anonymous writes of the account flow (sign-up, password recovery, confirmation
 * resend), by IP. One shared bucket on purpose: each door alone would multiply what a
 * loop gets to write per address.
 */
export const signUpThrottle = limiter.define('signUp', function (context) {
  return limiter
    .allowRequests(10)
    .every('1 hour')
    .usingKey(LimiterKey.ipOf(context))
})

/**
 * The ceilings of the policies a project gives to its own routes, apart from `limiter.define` so a
 * spec reads the rule each one produces (`toJSON()`) without an HTTP context or a store.
 */
export class ThrottleRule {
  /**
   * The account budget of every door that checks a password (sign-in, password check of the own
   * account): looser than the IP door because it is the ceiling a person who forgot the password
   * runs into, and `blockFor` so the window does not simply reopen. One constant for both doors:
   * the limiter reuses one counter only for the same options (`LimiterManager.use`).
   */
  static readonly ACCOUNT_BUDGET = {
    requests: 20,
    duration: '1 hour',
    blockDuration: '10 mins',
  } as const

  static signInAccount(bucket: string): ThrottlePolicy {
    const budget = ThrottleRule.ACCOUNT_BUDGET

    return limiter
      .allowRequests(budget.requests)
      .every(budget.duration)
      .blockFor(budget.blockDuration)
      .usingKey(bucket)
  }

  /**
   * An anonymous write that is not the account flow (public form, contact, anonymous row, public
   * report), by IP, or by user when the route reads a session: behind a session the write has an
   * author, and counting it by IP would let one NAT lock a classroom. The per-user count only holds
   * with `silentAuth()` declared before the throttle on the route; after it, `auth.user` is still
   * empty and the count is always by IP. `blockFor` makes
   * the loop pay: without it the window expires and the script writes thirty more.
   */
  static anonymousWrite(
    user: { readonly id: string | number } | undefined,
    ip: string,
  ): ThrottlePolicy {
    const throttle = limiter
      .allowRequests(30)
      .every('10 minutes')
      .blockFor('15 mins')

    return throttle.usingKey(
      LimiterKey.user('anonymous-write', user) ?? LimiterKey.ip(ip),
    )
  }

  /**
   * A costly route, even authenticated (AI call, export, import, payment gateway, connection
   * test): each request spends money, a third-party quota or minutes of CPU, so the ceiling is per
   * user, and one user does not exhaust everyone's. The scope keeps each costly door's quota apart
   * (an export does not eat the AI chat). Without a user (route declared before `auth()`) it falls
   * back to the IP instead of no limit.
   */
  static costly(
    scope: string,
    user: { readonly id: string | number } | undefined,
    ip: string,
  ): ThrottlePolicy {
    const throttle = limiter.allowRequests(10).every('1 minute')

    return throttle.usingKey(
      LimiterKey.user(`costly:${scope}`, user) ?? LimiterKey.ip(ip),
    )
  }
}

/**
 * The anonymous writes a project opens beyond the account flow (public form, contact, anonymous
 * row), one bucket per IP shared by all of them on purpose, like `signUpThrottle`: one door each
 * would multiply what a loop gets to write per address. The account flow keeps `signUpThrottle`.
 */
export const anonymousWriteThrottle = limiter.define(
  'anonymousWrite',
  function (context) {
    return ThrottleRule.anonymousWrite(context.auth.user, context.request.ip())
  },
)

/**
 * The per-user quota of costly routes. `costlyThrottle` is the shared bucket; a door whose quota
 * must not mix with the others (the AI chat, the export) gets its own scope, declared once in the
 * project's `start/limiter.ts`:
 *
 * ```ts
 * export const aiThrottle = CostlyThrottle.define('ai')
 * ```
 *
 * The scope is the policy name too, so two scopes never share a counter in the store. `shared` is
 * reserved for `costlyThrottle`: a second `define('shared')` would be another policy under the same
 * name, splitting the shared counter, so `define` refuses it at boot.
 */
export class CostlyThrottle {
  static readonly SHARED = 'shared'

  /** The shared bucket, the only policy under the reserved scope. */
  static readonly shared = CostlyThrottle.named(CostlyThrottle.SHARED)

  static define(scope: string) {
    if (scope === CostlyThrottle.SHARED) {
      throw new Error(
        `CostlyThrottle scope "${CostlyThrottle.SHARED}" is reserved for costlyThrottle; import it instead`,
      )
    }

    return CostlyThrottle.named(scope)
  }

  private static named(scope: string) {
    return limiter.define(`costly_${scope}`, function (context) {
      return ThrottleRule.costly(scope, context.auth.user, context.request.ip())
    })
  }
}

export const costlyThrottle = CostlyThrottle.shared

/**
 * The session renewal, by the hash of the refresh token. Each token serves once (rotation
 * consumes it), so ten tries with the same one is already a loop. Without the cookie it
 * falls back to the IP: there is no session to renew and the answer is 401 anyway.
 */
export const refreshThrottle = limiter.define('refresh', function (context) {
  const key = LimiterKey.refresh(context.request.cookie(SESSION_TOKEN.REFRESH))

  if (!key)
    return limiter
      .allowRequests(30)
      .every('1 minute')
      .usingKey(LimiterKey.ipOf(context))

  return limiter.allowRequests(10).every('1 minute').usingKey(key)
})

/**
 * A write on the own account that checks no password (the e-mail change confirmation, by its
 * token), by user: without a ceiling it is a guessing loop for whoever stole a session cookie. The
 * password check counts its misses in the sign-in budget instead (`PasswordAttempts`). Without a user
 * (route declared before `auth()`) it falls back to the IP instead of no limit.
 */
export const accountThrottle = limiter.define('account', function (context) {
  const throttle = limiter
    .allowRequests(10)
    .every('15 minutes')
    .blockFor('15 mins')
  return throttle.usingKey(
    LimiterKey.user('account', context.auth.user) ?? LimiterKey.ipOf(context),
  )
})

/**
 * The upload writes (open, sign parts, complete), by user: behind one NAT, a per-IP quota
 * would let one person exhaust everyone's. High because each part of a large file is a
 * request, and the ceiling counts requests, not files.
 */
export const uploadThrottle = limiter.define('upload', function (context) {
  const throttle = limiter.allowRequests(60).every('1 hour')
  return throttle.usingKey(
    LimiterKey.user('upload', context.auth.user) ?? LimiterKey.ipOf(context),
  )
})

/**
 * The doors that resolve a tenant from a public credential, by IP (DECISIONS.md #583). A short code
 * a person types is guessable, so the ceiling is what makes it safe: few tries a minute, and
 * `blockFor` turns the ceiling into a cost. The tries on one credential are counted apart
 * (`CredentialAttempts`), so many addresses cannot hammer one code either.
 */
export const credentialThrottle = limiter.define(
  'credential',
  function (context) {
    return limiter
      .allowRequests(10)
      .every('1 minute')
      .blockFor('15 mins')
      .usingKey(LimiterKey.ipOf(context))
  },
)

/**
 * The same doors, by credential, and counting only the miss (DECISIONS.md #583): the room code of a
 * class is shared by thirty students and every right one is a request, so a ceiling that counted
 * them all would lock the eleventh student out, and anyone in the class could lock the code for the
 * rest. The ceiling is the `penalize` of the limiter
 * (_doc-lib/adonisjs.md#guides/security/rate-limiting, https://docs.adonisjs.com/guides/security/rate-limiting,
 * "Preventing brute-force login attacks"): the callback runs while requests are left, a failure
 * consumes one, and the key blocks when they are gone. The middleware runs it, because only it knows
 * whether the credential resolved; the IP policy above still counts every request.
 *
 * The project names one per kind and gives it to the route (`attempts`):
 *
 * ```ts
 * export const classCodeAttempts = new CredentialAttempts('classCode')
 * ```
 *
 * The key is the locator only, never the secret of a token (`<locator>.<secret>`): guesses at the
 * secret of one locator are one bucket, however many secrets were tried, and the secret is not in
 * the store.
 */
export class CredentialAttempts {
  static readonly REQUESTS = 10
  static readonly DURATION = '10 minutes'
  static readonly BLOCK = '10 mins'

  /** `manager` is the house limiter; a spec hands one with the memory store. */
  constructor(
    readonly name: string,
    private readonly manager: Pick<typeof limiter, 'use'> = limiter,
  ) {}

  /**
   * Runs `lookup`: a throw from it (the 404) counts one failure, a return resets the count, and
   * with the ceiling reached it answers the limiter's 429 without running it. A locator that is
   * not usable has no key, so it is not counted (it names nothing, and the IP policy holds it).
   */
  async penalize<T>(
    locator: string,
    lookup: () => Promise<T>,
  ): Promise<[null, T] | [Throttled, null]> {
    const key = LimiterKey.credential(this.name, locator)

    if (!key) return [null, await lookup()]

    return this.manager
      .use({
        requests: CredentialAttempts.REQUESTS,
        duration: CredentialAttempts.DURATION,
        blockDuration: CredentialAttempts.BLOCK,
      })
      .penalize(key, lookup)
  }
}

/**
 * The password check of the own account (`PUT /account/profile` with `currentPassword`), counting
 * only the miss (DECISIONS.md #989): a loop of wrong ones would be a guessing oracle outside the
 * sign-in ceilings (CWE-307) for whoever holds a stolen session cookie, so each wrong password spends
 * one of the account's sign-in budget (`LimiterKey.passwordCheck`, same options as
 * `signInAccountThrottle`, so the same counter in the store), and with the budget gone the check
 * answers 429 without running. A right password, or an edit that fails for another reason, spends
 * nothing, and the success clears the count like a right sign-in would: it is the `penalize` of the
 * limiter (_doc-lib/adonisjs.md#guides/security/rate-limiting,
 * https://docs.adonisjs.com/guides/security/rate-limiting, "Preventing brute-force login attacks").
 */
export class PasswordAttempts {
  /** `manager` is the house limiter; a spec hands one with the memory store. */
  constructor(
    private readonly manager: Pick<typeof limiter, 'use'> = limiter,
  ) {}

  /**
   * Runs `check`; when `missed` says its result is a wrong password, the miss is counted and the
   * result still comes back for the caller to answer. With the budget gone, the limiter's 429.
   * Without a `currentPassword` the request checks no password and runs straight, never touching
   * the budget: someone who knows only the e-mail and drained the sign-in must not lock the
   * owner's other edits.
   */
  async penalize<T>(
    userId: string,
    currentPassword: unknown,
    check: () => Promise<T>,
    missed: (result: T) => boolean,
  ): Promise<[null, T] | [Throttled, null]> {
    if (currentPassword === undefined || currentPassword === null)
      return [null, await check()]
    // A box and not a `let`: assigned inside the callback, a `let` reads back as its initial type.
    const held: Array<{ readonly value: T }> = []
    try {
      return await this.manager
        // A copy: `use` parses the durations in place.
        .use({ ...ThrottleRule.ACCOUNT_BUDGET })
        .penalize(LimiterKey.passwordCheck(userId), async () => {
          const result = await check()
          held.push({ value: result })
          if (missed(result)) throw new PasswordMiss()

          return result
        })
    } catch (error) {
      const [miss] = held
      if (error instanceof PasswordMiss && miss) return [null, miss.value]
      throw error
    }
  }
}
