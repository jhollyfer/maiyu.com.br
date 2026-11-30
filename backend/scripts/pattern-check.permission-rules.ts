/**
 * The `pattern:check` rules of the permissions (`backend.md` §4.14, DECISIONS.md #1236): a route
 * behind the session names who may call it, and every slug of the catalog has a label in every
 * language. Apart from `pattern-check.rules.ts` by subject; the engine adds them to the catalog,
 * and the project still edits nothing here (its list is `ANY_ACCOUNT_ROUTES`, in
 * `scripts/pattern-check.config.ts`).
 */
import {
  PatternRules,
  type Rule,
  type SourceFile,
} from './pattern-check.rules.ts'

const SPEC = /\.(unit|e2e)\.spec\.ts$|\.test\.tsx?$/
const ROUTE_FILE = /^backend\/start\/.+\.ts$/
const MESSAGES = /^frontend\/messages\/[^/]+\.json$/
const SECTION = 'backend.md §4.14'
/** Who reads the labels of the catalog: the groups screen's, of the optional block `groups`. */
const LABELS_FILE = 'frontend/src/lib/permission-labels.ts'

/**
 * The router methods that register routes; `group` is read apart. `route` takes its verbs as an
 * argument and `resource` registers one route per action: each is one entry, and its guard has to
 * cover all of it.
 */
const VERBS = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'any',
  'route',
  'resource',
  'shallowResource',
] as const
const RESOURCES: ReadonlyArray<string> = ['resource', 'shallowResource']
const CALL = new RegExp(
  `\\brouter\\s*\\.\\s*(group|${VERBS.join('|')})\\s*\\(`,
  'g',
)
const LINK = /^\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/
const MIDDLEWARE = /\bmiddleware\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g
const QUOTED = /^\s*(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/
const STRING = /(['"`])(?:(?!\1)[^\\\n]|\\.)*\1/g
const IDENTIFIER = /[A-Za-z_$][\w$]*/g
/** The middleware that open the route on purpose: with one written, the chain has its door. */
const DOORS: ReadonlyArray<string> = ['public', 'documentation']

/**
 * A route that any signed-in account calls, by its `.as()` name, with the reason: its own profile,
 * its own orders. The project lists its own in `scripts/pattern-check.config.ts`
 * (`ANY_ACCOUNT_ROUTES`).
 */
export type AnyAccountRoute = {
  readonly route: string
  readonly reason: string
}

/** One route of a routes file, as its text declares it. */
export type DeclaredRoute = {
  /** The line (1-based) of the `router.<verb>(` call. */
  readonly line: number
  readonly verb: string
  readonly path: string
  /** The `.as()` name, with the groups' own; empty when the route has none. */
  readonly name: string
  /** The named middleware of the route's chain, then of each group around it, inside out. */
  readonly guards: ReadonlyArray<string>
  /**
   * A `.use()` of the chain takes something the text does not show: a variable, a spread, a call
   * that is not `middleware.<name>()`. The guard may be in there, and the rule cannot tell.
   */
  readonly opaque: boolean
}

type Call = {
  readonly kind: string
  readonly start: number
  /** The index of the `)` that closes the call's arguments. */
  readonly end: number
  readonly argumentsText: string
  readonly links: ReadonlyArray<{
    readonly name: string
    readonly text: string
  }>
}

/** One slug of the catalog and the message key that labels it. */
export type LabelledSlug = {
  readonly slug: string
  readonly key: string
}

export class PermissionRules {
  /** The middleware that say who may call: the permission, the platform owner. */
  static readonly GUARDS: ReadonlyArray<string> = ['can', 'owner']

  /**
   * The role middleware, still a guard while a project's own routes move to `can()`; they leave the
   * kit with the tenant (`_standards/MIGRATIONS.md`), and from then on only `GUARDS` counts.
   */
  static readonly ROLE_GUARDS: ReadonlyArray<string> = [
    'role',
    'staff',
    'platform',
    'customer',
  ]

  /**
   * The kit routes any signed-in account calls: its own session, its own account, the pickers and
   * the files and charges whose reach is the policy's, per record (`bouncer-required`). Read only
   * where the route exists: a block left off takes its routes away (`kit-manifest.mjs`).
   */
  static readonly KIT_ANY_ACCOUNT_ROUTES: ReadonlyArray<AnyAccountRoute> = [
    {
      route: 'authentication.sessions.sign-out',
      reason: 'ends the session that calls it',
    },
    ...['show', 'update'].map((action) => ({
      route: `account.profile.${action}`,
      reason: "the account's own profile",
    })),
    {
      route: 'account.email.confirm',
      reason: "the e-mail change of the account's own profile",
    },
    ...['list', 'select'].map((action) => ({
      route: `authentication.tenants.${action}`,
      reason: "the account's own memberships",
    })),
    {
      route: 'lookup.users.paginate',
      reason: 'the account picker of the forms, scoped by the use case',
    },
    ...[
      'paginate',
      'create',
      'create-for-tenant',
      'complete',
      'parts',
      'show',
      'delete',
      'download',
    ].map((action) => ({
      route: `storages.files.${action}`,
      reason: 'the StoragePolicy decides who reads or writes the file',
    })),
    ...['paginate', 'show', 'receipt', 'confirm', 'reject', 'refund'].map(
      (action) => ({
        route: `payments.charges.${action}`,
        reason: 'the ChargePolicy decides who attaches or reviews the charge',
      }),
    ),
  ]

  /**
   * The index of the `)` that closes the `(` at `open`, skipping what a string holds (a path like
   * `':name(.*)'` has its own parentheses). `-1` when the text ends first.
   */
  static closing(text: string, open: number): number {
    let depth = 0
    let quote = ''
    for (let index = open; index < text.length; index++) {
      const char = text.charAt(index)
      if (quote) {
        if (char === '\\') index++
        if (char === quote) quote = ''
        continue
      }
      if (char === "'" || char === '"' || char === '`') quote = char
      if (char === '(') depth++
      if (char === ')') depth--
      if (char === ')' && depth === 0) return index
    }

    return -1
  }

  /** The `router.<verb>(` and `router.group(` calls of a text with no comments, with their chains. */
  static calls(code: string): ReadonlyArray<Call> {
    const calls: Call[] = []
    for (const match of code.matchAll(CALL)) {
      const open = match.index + match[0].length - 1
      const end = PermissionRules.closing(code, open)
      if (end < 0) continue

      const links: Array<{ name: string; text: string }> = []
      let cursor = end + 1
      for (;;) {
        const link = LINK.exec(code.slice(cursor))
        if (!link?.[1]) break
        const linkOpen = cursor + link[0].length - 1
        const linkEnd = PermissionRules.closing(code, linkOpen)
        if (linkEnd < 0) break
        links.push({ name: link[1], text: code.slice(linkOpen + 1, linkEnd) })
        cursor = linkEnd + 1
      }

      calls.push({
        kind: match[1] ?? '',
        start: match.index,
        end,
        argumentsText: code.slice(open + 1, end),
        links,
      })
    }

    return calls
  }

  /** The links of a chain that apply middleware. */
  static uses(call: Call): Call['links'] {
    return call.links.filter(
      (link) => link.name === 'use' || link.name === 'middleware',
    )
  }

  /**
   * The named middleware a chain applies: every `middleware.<name>(` of its `.use()` links. On a
   * resource, `.use(actions, ...)` reaches only the actions it lists: a guard counts when the list
   * is `'*'`, while `auth` on any action already puts the resource behind the session.
   */
  static guardsOf(call: Call): ReadonlyArray<string> {
    const guards = [...PermissionRules.GUARDS, ...PermissionRules.ROLE_GUARDS]

    return PermissionRules.uses(call).flatMap((link) => {
      const names = [...link.text.matchAll(MIDDLEWARE)].map(
        (match) => match[1] ?? '',
      )
      const partial =
        RESOURCES.includes(call.kind) && QUOTED.exec(link.text)?.[2] !== '*'
      if (!partial) return names

      return names.filter((name) => !guards.includes(name))
    })
  }

  /**
   * A `.use()` of the chain holds something that is not a string, a `middleware.<name>(...)` call
   * nor a limiter (`<what>Throttle`, `start/limiter.ts`): a variable, a spread or a helper, whose
   * content this text does not show.
   */
  static isOpaque(call: Call): boolean {
    return PermissionRules.uses(call).some((link) => {
      let rest = link.text.replace(STRING, ' ')
      for (;;) {
        const match = new RegExp(MIDDLEWARE.source).exec(rest)
        if (!match) break
        const open = match.index + match[0].length - 1
        const end = PermissionRules.closing(rest, open)
        if (end < 0) break
        rest = `${rest.slice(0, match.index)} ${rest.slice(end + 1)}`
      }

      return (rest.match(IDENTIFIER) ?? []).some(
        (name) => !name.endsWith('Throttle'),
      )
    })
  }

  /** The first argument of a chain link when it is a string literal (`.as('x')`), else empty. */
  static literalOf(call: Call, name: string): string {
    const link = call.links.find((each) => each.name === name)

    return QUOTED.exec(link?.text ?? '')?.[2] ?? ''
  }

  /**
   * The routes a routes file declares, each with the guards of its own chain and of every group
   * around it. Over the text, like the rest of the catalog: the route registered by a helper of
   * another file is not seen, and `authz:check` is what reads the router itself.
   */
  static routes(text: string): ReadonlyArray<DeclaredRoute> {
    const code = PatternRules.uncommented(text)
    const calls = PermissionRules.calls(code)
    const groups = calls.filter((call) => call.kind === 'group')

    return calls
      .filter((call) => call.kind !== 'group')
      .map((call) => {
        const around = groups
          .filter((group) => group.start < call.start && call.start < group.end)
          .toSorted((left, right) => right.start - left.start)
        const names = [
          ...around
            .toReversed()
            .map((group) => PermissionRules.literalOf(group, 'as')),
          PermissionRules.literalOf(call, 'as'),
        ]

        return {
          line: PatternRules.lineAt(code, call.start),
          verb: call.kind.toUpperCase(),
          path: QUOTED.exec(call.argumentsText)?.[2] ?? '',
          name: names.filter(Boolean).join('.'),
          guards: [
            ...PermissionRules.guardsOf(call),
            ...around.flatMap((group) => PermissionRules.guardsOf(group)),
          ],
          opaque: [call, ...around].some((each) =>
            PermissionRules.isOpaque(each),
          ),
        }
      })
  }

  /**
   * How a finding names a route: its `.as()` name, or the verb and the path when it has none, and
   * what to do when the guard may be in a variable.
   */
  static label(route: DeclaredRoute): string {
    const name = route.name || `${route.verb} ${route.path}`
    if (!route.opaque) return name

    return `${name} (a guard handed by a variable is not read: write \`middleware.<name>()\` on the chain)`
  }

  /**
   * The route asks for a session, or may ask for one where this text cannot see: `auth` written on
   * the chain, or a `.use()` with a variable and no door (`public`, `documentation`) written.
   */
  static behindSession(route: DeclaredRoute): boolean {
    if (route.guards.includes('auth')) return true

    return route.opaque && !route.guards.some((guard) => DOORS.includes(guard))
  }

  /**
   * The routes behind `auth()` with no guard on the chain and outside the any-account lists. A route
   * with no `auth()` is not this rule's: it is public, optional or the 401 of `session-required`.
   * A chain that takes its middleware from a variable is accused too, unless a guard or a door is
   * written beside it: what cannot be read is not taken as guarded.
   */
  static unguarded(
    text: string,
    entries: ReadonlyArray<AnyAccountRoute>,
  ): ReadonlyArray<DeclaredRoute> {
    const open = new Set(
      [...PermissionRules.KIT_ANY_ACCOUNT_ROUTES, ...entries].map(
        (entry) => entry.route,
      ),
    )
    const guards = [...PermissionRules.GUARDS, ...PermissionRules.ROLE_GUARDS]

    return PermissionRules.routes(text).filter(
      (route) =>
        PermissionRules.behindSession(route) &&
        !route.guards.some((guard) => guards.includes(guard)) &&
        !open.has(route.name),
    )
  }

  /**
   * The rule over the routes behind the session (`backend.md` §4.14): each one carries `can()` or
   * `owner()` on its chain, or is listed as a route any account calls, with the reason.
   */
  static permissionRequired(
    entries: ReadonlyArray<AnyAccountRoute>,
  ): ReadonlyArray<Rule> {
    return [
      {
        id: 'permission-required',
        section: SECTION,
        message:
          'a route behind `auth()` says who may call it: `middleware.can(PERMISSION.X)` or `middleware.owner()` on the group or on the route, or, when any signed-in account calls it, an entry in `ANY_ACCOUNT_ROUTES` (`scripts/pattern-check.config.ts`) with the reason',
        scope: ROUTE_FILE,
        exclude: SPEC,
        lines: (file) =>
          PermissionRules.unguarded(file.text, entries).map(
            (route) => route.line,
          ),
        detail: (file, line) =>
          PermissionRules.unguarded(file.text, entries)
            .filter((route) => route.line === line)
            .map((route) => PermissionRules.label(route))
            .join(', '),
      },
    ]
  }

  /** The `.as()` names of every route the routes files declare. */
  static routeNames(files: ReadonlyArray<SourceFile>): ReadonlySet<string> {
    return new Set(
      files
        .filter((file) => ROUTE_FILE.test(file.path) && !SPEC.test(file.path))
        .flatMap((file) => PermissionRules.routes(file.text))
        .map((route) => route.name),
    )
  }

  /** The keys of the object literal `export const <name> = { ... }` of a source, in order. */
  static keysOf(text: string, name: string): ReadonlyArray<string> {
    const code = PatternRules.uncommented(text)
    const body = new RegExp(
      `export\\s+const\\s+${name}\\s*=\\s*\\{([^}]*)\\}`,
    ).exec(code)?.[1]

    return [...(body ?? '').matchAll(/(?:^|[\s,{])([A-Z][A-Z0-9_]*)\s*:/g)].map(
      (match) => match[1] ?? '',
    )
  }

  /**
   * The slugs of the catalog as `shared/src/enums/` declares them, each with its message key
   * (`_standards/i18n.md`): `kit_permission_<slug>` for the kit's and `permission_<slug>` for the
   * project's, in lower case like every message key.
   */
  static slugs(files: ReadonlyArray<SourceFile>): ReadonlyArray<LabelledSlug> {
    const read = (path: string, name: string, prefix: string) =>
      PermissionRules.keysOf(
        files.find((file) => file.path === path)?.text ?? '',
        name,
      ).map((slug) => ({ slug, key: `${prefix}${slug.toLowerCase()}` }))

    return [
      ...read(
        'shared/src/enums/permission.ts',
        'KIT_PERMISSION',
        'kit_permission_',
      ),
      ...read(
        'shared/src/enums/permission.project.ts',
        'PROJECT_PERMISSION',
        'permission_',
      ),
    ]
  }

  /** The message keys of a language file; none when it is not a JSON object. */
  static messageKeys(text: string): ReadonlySet<string> {
    let parsed: unknown = null
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
    if (!parsed || typeof parsed !== 'object') return new Set()

    return new Set(Object.keys(parsed))
  }

  /** The label keys of the catalog a language file lacks. */
  static missingLabels(
    file: SourceFile,
    slugs: ReadonlyArray<LabelledSlug>,
  ): ReadonlyArray<string> {
    const keys = PermissionRules.messageKeys(file.text)

    return slugs.map((each) => each.key).filter((key) => !keys.has(key))
  }

  /**
   * The rule over the language files of the frontend (`backend.md` §4.14): every slug of the catalog
   * has its label in each one, or the groups screen shows a key to whoever grants the permission.
   * Built with the files of the run, like `signupConflict`: the catalog lives in `shared/`. Only with
   * the screen: the labels are read by `permission-labels.ts`, of the optional block `groups`, and
   * without it the sync prunes the keys nobody calls (DECISIONS.md #1295).
   */
  static catalogLabels(files: ReadonlyArray<SourceFile>): Rule {
    const screen = files.some((file) => file.path === LABELS_FILE)
    const slugs = PermissionRules.slugs(files).filter(() => screen)

    return {
      id: 'permission-catalog-labels',
      section: SECTION,
      message:
        "every permission of the catalog has its label in every `messages/<locale>.json`: `kit_permission_<slug>` comes with the kit, `permission_<slug>` (lower case) is the project's. Missing",
      scope: MESSAGES,
      lines: (file) =>
        PatternRules.whole(
          PermissionRules.missingLabels(file, slugs).length > 0,
        ),
      detail: (file) => PermissionRules.missingLabels(file, slugs).join(', '),
    }
  }
}
