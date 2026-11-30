/**
 * The exceptions the project owns (`_standards/architecture.md` §6): `pattern:check` reads
 * `PATTERN_EXCEPTIONS`, and `depcruise.config.ts` reads `configuration.temporaryExceptions`.
 * Every entry carries the reason, and one that no longer matches a finding fails.
 *
 * Extension point (KIT.md §3.4): a new project starts with every list empty.
 */
import type { AnyAccountRoute } from './pattern-check.permission-rules.ts'
import type { BouncerRequiredEntry } from './pattern-check.route-rules.ts'
import type { PatternException } from './pattern-check.ts'

/** A layer import the conformity work has not fixed yet, with the batch that resolves it. */
export type TemporaryException = {
  readonly check: 'depcruise'
  readonly rule: string
  readonly file: string
  readonly target?: string
  readonly reason: string
}

export const PATTERN_EXCEPTIONS: ReadonlyArray<PatternException> = []

export const configuration: {
  readonly temporaryExceptions: ReadonlyArray<TemporaryException>
} = {
  temporaryExceptions: [],
}

/**
 * The validators of the public sign-ups, by exported name (DECISIONS.md #799): every route without a
 * login that creates an account or a business (`AuthenticationSignUpValidator`). `pattern:check`
 * refuses a document, phone, address, Pix key, bank or birth field in them (rule
 * `public-signup-minimum`): the sign-up asks only for the minimum, and the rest is completed after
 * the login. `phone` is the one exception, alone or next to `email` (the login is e-mail and/or phone,
 * DECISIONS.md #396). The check does not guess which route is a sign-up, so the project lists them; a name
 * that no validator declares fails too. Empty when the project has no public sign-up.
 */
export const PUBLIC_SIGNUP_VALIDATORS: ReadonlyArray<string> = []

/**
 * The project's controllers with a per-record rule that is not only ownership (DECISIONS.md #987):
 * "nobody archives their own account", "only the owner or the administrator downloads the file".
 * `pattern:check` refuses each one that does not call `ctx.bouncer` (rule `bouncer-required`,
 * `backend.md` §4.6), and an entry whose file does not exist. The path is from the repository root
 * (`backend/app/features/...`), with the reason. The kit's own controllers are already checked by
 * the rule; empty when the project has none of its own.
 */
export const BOUNCER_REQUIRED: ReadonlyArray<BouncerRequiredEntry> = []

/**
 * The project's routes any signed-in account calls (`backend.md` §4.14, DECISIONS.md #1236): its own
 * orders, its own notifications. `pattern:check` refuses a route behind `auth()` with no
 * `middleware.can()` nor `middleware.owner()` on its chain (rule `permission-required`) unless it is
 * listed here by its `.as()` name, with the reason, and refuses an entry that names no route. The
 * kit's own routes of this kind (the profile, the uploads) are already in the rule; empty when the
 * project has none of its own.
 */
export const ANY_ACCOUNT_ROUTES: ReadonlyArray<AnyAccountRoute> = []
