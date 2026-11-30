/**
 * The `pattern:check` rule catalog (DECISIONS.md #359, KIT.md §5): each `rule` points at the
 * section of the standard it applies, so a finding says which decision was broken. What ESLint
 * does not reach because it depends on *where* the file is lives here; the project never edits this
 * file, it only lists exceptions in `scripts/pattern-check.config.ts`.
 *
 * Paths are relative to the repository root (`backend/...`, `frontend/...`, `shared/...`), with
 * the `/` separator. Rules work over text already read: the spec builds files in memory.
 */

export type SourceFile = {
  readonly path: string
  readonly text: string
}

export type Rule = {
  readonly id: string
  readonly section: string
  readonly message: string
  /**
   * The doc decisions this rule enforces, by id (`<lib>#<n>`, `_standards/tooling.md` §11.1). Only a
   * rule that *is* a bullet of "Decisões que a doc impõe" has it; the block of the lib points back
   * with `covered: pattern-check/<id>`, and the upstream validator refuses one without the other.
   */
  readonly doc?: ReadonlyArray<string>
  /** Files the rule reads. */
  readonly scope: RegExp
  readonly exclude?: RegExp
  /** Lines (1-based) that break the rule; a file-level rule answers `[1]`. */
  readonly lines: (file: SourceFile) => ReadonlyArray<number>
  /** What the finding adds to `message` for one of its lines (the field name, for a sign-up). */
  readonly detail?: (file: SourceFile, line: number) => string
}

const SPEC = /\.(unit|e2e)\.spec\.ts$|\.test\.tsx?$/

/** Where a controller or use-case lives: `features/<module>/<resource>/<action>/` (`backend.md` §1.2). */
export type ActionPath = {
  readonly module: string
  readonly resource: string
  readonly action: string
}

/**
 * A rule over the whole tree rather than one file: what is missing has no file to point at
 * (`required-directory`). It answers the path the finding names.
 */
export type TreeRule = {
  readonly id: string
  readonly section: string
  readonly message: string
  readonly paths: (files: ReadonlyArray<SourceFile>) => ReadonlyArray<string>
}

/**
 * The cross-cutting folders of `app/` that exist from the start, even empty (`backend.md` §1.1,
 * "Regra de criação"): the transversal mechanism, never the optional one (`jobs/`, mail, queue).
 */
const REQUIRED_DIRECTORIES = [
  'abilities',
  'core',
  'domain',
  'exceptions',
  'features',
  'guards',
  'middleware',
  'models',
  'policies',
  'repositories',
  'services',
  'validators',
] as const

/** An action file: a controller or use-case, never its spec. */
const ACTION = /^backend\/app\/features\/.+\.(controller|use-case)\.ts$/
const USE_CASE = /^backend\/app\/features\/.+\.use-case\.ts$/
const CONTROLLER = /^backend\/app\/features\/.+\.controller\.ts$/

export class PatternRules {
  /** The lines whose text matches `pattern`. */
  static matching(text: string, pattern: RegExp): ReadonlyArray<number> {
    const out: number[] = []
    text.split('\n').forEach((line, index) => {
      if (pattern.test(line)) out.push(index + 1)
    })
    return out
  }

  /** The lines where a match of `pattern` (a `g` regex over the whole text) starts, once each. */
  static matchingAcross(text: string, pattern: RegExp): ReadonlyArray<number> {
    const lines = new Set<number>()
    for (const match of text.matchAll(pattern))
      lines.add(PatternRules.lineAt(text, match.index))

    return [...lines]
  }

  /**
   * Every way code outside a process declares the tenant scope (DECISIONS.md #1013): a call to
   * `TenantScope.system`/`of` (with a generic, spaces or a line break before the name, `.call`),
   * an indexed access, a destructuring, an alias or a renamed import of `TenantScope`, and any use
   * of `JobDispatch`, the only exit from the request.
   */
  static readonly TENANT_SCOPE_DECLARATION =
    /\bTenantScope\s*\.\s*(?:system|of)\b|\bTenantScope\s*\[|\{[^}]*\}\s*=\s*TenantScope\b|\bTenantScope\s+as\s+\w|=\s*TenantScope\s*(?:;|\n|$)|\bJobDispatch\b/g

  /**
   * `uncommented`, and then the contents of every one-line string and template blanked (line count
   * kept): a message that names `TenantScope.system` is not a call.
   */
  static code(text: string): string {
    const blank = (literal: string) =>
      literal.slice(0, 1) + ' '.repeat(literal.length - 2) + literal.slice(-1)

    return PatternRules.uncommented(text).replace(
      /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\\n])*`/g,
      blank,
    )
  }

  /**
   * Leaving the async context by hand, outside `core/`: the framework's exit, a storage or resource
   * of one's own (also `node:events`' `EventEmitterAsyncResource`), or `Reflect` over the tenant
   * pieces (DECISIONS.md #1013).
   */
  static readonly ASYNC_CONTEXT_BYPASS =
    /\brunOutsideContext\b|\bAsyncLocalStorage\b|\b(?:EventEmitter)?AsyncResource\b|\bReflect\s*\.\s*\w+\s*\(\s*(?:TenantScope|JobDispatch)\b/g

  /**
   * A job's spec seam named outside a spec (DECISIONS.md #1013): `dispatchingWith` swaps the queue for
   * a fake, so only a spec calls it. Its own declaration (`static async dispatchingWith`) is not a use.
   */
  static readonly SPEC_SEAM = /(?<!\bstatic\s+async\s+)\bdispatchingWith\b/g

  /** `[1]` when the whole file breaks the rule, `[]` otherwise. */
  static whole(broken: boolean): ReadonlyArray<number> {
    if (broken) return [1]
    return []
  }

  static basename(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1)
  }

  /**
   * The text with every comment blanked and the line count kept: the kit's JSDoc names, in prose,
   * the patterns the rules refuse.
   */
  static uncommented(text: string): string {
    const blank = (comment: string) => comment.replace(/[^\n]/g, ' ')

    return text
      .replace(/\/\*[\s\S]*?\*\//g, blank)
      .replace(/\/\/[^\n]*/g, blank)
  }

  /**
   * Lines that open a native interactive element the shadcn registry already has. Comments are
   * blanked first (line count kept) because the kit's JSDoc names `<button>` in prose; the line
   * right after `eslint-disable-next-line no-restricted-syntax` is skipped, so the exception ESLint
   * accepts with a reason is the same one this rule accepts.
   */
  static rawInteractive(text: string): ReadonlyArray<number> {
    const code = PatternRules.uncommented(text)
    const lines = text.split('\n')
    const out: number[] = []
    // shortcut: `<input` looks ahead to the next `/>` for `type="file"`; an input whose attributes
    // hold JSX escapes, upgrade to the TSX AST when one does.
    for (const match of code.matchAll(
      /<(button|select|textarea|label|table|dialog|form|progress|hr|input)(?=[\s/>])/g,
    )) {
      const index = match.index
      // The element given to a Base UI `render` prop is the tag the `ui/` component renders
      // (`nativeButton`), not a raw one: the same exception as the frontend ESLint selector.
      if (/render=\{\s*$/.test(code.slice(0, index))) continue
      if (
        match[1] === 'input' &&
        code.slice(index, code.indexOf('/>', index) + 1).includes('type="file"')
      )
        continue
      const line = code.slice(0, index).split('\n').length
      if (
        /eslint-disable-next-line no-restricted-syntax/.test(
          lines[line - 2] ?? '',
        )
      )
        continue
      out.push(line)
    }
    return out
  }

  /**
   * Lines where a `Button` is given a router `Link` (or a plain `<a>`) in its `render` prop, which
   * is how a link gets the look of a button: `<Button render={<Link to="/x" />}>`. Base UI's `Button`
   * forces `role="button"` on what it renders and erases the link, or warns about `nativeButton`
   * (_doc-lib/shadcn.md#button). A link that looks like a button is the `Link` itself with
   * `buttonVariants`. Only the exact `Button`: another component may take a `Link` in `render` on
   * purpose (`SheetClose nativeButton={false} render={<Link />}`, `SidebarMenuButton`).
   *
   * The owner of the `render` is the nearest `<Tag` before it that is not inside a `{...}` (an
   * attribute such as `icon={<X />}` holds JSX of its own). Comments are blanked first (line count
   * kept), because the kit's JSDoc names the pattern it forbids; the line after an
   * `eslint-disable-next-line no-restricted-syntax` is skipped, the same exception the other rules take.
   * shortcut: a backward brace scan, not the TSX AST; a `render` string holding `{` escapes, upgrade
   * to the AST when one does.
   */
  static linkAsButton(text: string): ReadonlyArray<number> {
    const code = PatternRules.uncommented(text)
    const lines = text.split('\n')
    const out: number[] = []
    for (const match of code.matchAll(/\brender=\{\s*<(Link|a)(?=[\s/>])/g)) {
      if (PatternRules.openingTag(code, match.index) !== 'Button') continue
      const line = code.slice(0, match.index).split('\n').length
      if (
        /eslint-disable-next-line no-restricted-syntax/.test(
          lines[line - 2] ?? '',
        )
      )
        continue
      out.push(line)
    }
    return out
  }

  /**
   * The `<module>/<resource>/<action>` of a controller or use-case in its action folder
   * (`backend.md` §1.2), or `null` for any other file.
   */
  static action(path: string): ActionPath | null {
    const match =
      /^backend\/app\/features\/(?<module>[a-z0-9-]+)\/(?<resource>[a-z0-9-]+)\/(?<action>[a-z0-9-]+)\/\k<action>\.(controller|use-case)\.ts$/.exec(
        path,
      )
    if (!match?.groups) return null

    return {
      module: match.groups.module ?? '',
      resource: match.groups.resource ?? '',
      action: match.groups.action ?? '',
    }
  }

  /**
   * The resource folder and its singular candidates (`cities` → `city`, `files` → `file`,
   * `boxes` → `box`). A heuristic, assumed as such: the rules accept every candidate, so it only
   * widens what passes and never decides alone (`backend.md` §3, "recurso no singular").
   */
  static singulars(resource: string): ReadonlyArray<string> {
    return [
      ...new Set([
        resource,
        resource.replace(/ies$/, 'y'),
        resource.replace(/es$/, ''),
        resource.replace(/s$/, ''),
      ]),
    ]
  }

  /** `sign-in` → `SignIn`. */
  static pascal(segment: string): string {
    return segment
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join('')
  }

  /** The class names the path authorizes: `<Module><Resource><Action><suffix>` (`backend.md` §3). */
  static classNames(path: ActionPath, suffix: string): ReadonlyArray<string> {
    return PatternRules.singulars(path.resource).map(
      (resource) =>
        `${PatternRules.pascal(path.module)}${PatternRules.pascal(resource)}${PatternRules.pascal(path.action)}${suffix}`,
    )
  }

  /** The 500 codes the path authorizes: `<MODULE>_<RESOURCE>_<ACTION>_ERROR` (`backend.md` §3). */
  static errorCodes(path: ActionPath): ReadonlyArray<string> {
    const upper = (segment: string) => segment.replace(/-/g, '_').toUpperCase()

    return PatternRules.singulars(path.resource).map(
      (resource) =>
        `${upper(path.module)}_${upper(resource)}_${upper(path.action)}_ERROR`,
    )
  }

  /** The class suffix of an action file: `Controller` or `UseCase`. */
  static classSuffix(path: string): string {
    if (path.endsWith('.controller.ts')) return 'Controller'

    return 'UseCase'
  }

  /**
   * The lines that throw something other than what the layer allows: the error a `catch` of the
   * same file caught, rethrown (`throw error`), and, when `bug` is on, a `new Error(...)` that marks
   * a state the code never reaches. `Promise.reject(...)` is the same `throw`.
   */
  static disallowedThrows(text: string, bug: boolean): ReadonlyArray<number> {
    const code = PatternRules.uncommented(text)
    const caught = new Set(
      [...code.matchAll(/\bcatch\s*\(\s*([A-Za-z_$][\w$]*)/g)].map(
        (match) => match[1] ?? '',
      ),
    )
    const out: number[] = []
    for (const match of code.matchAll(
      /\bthrow\s+([^\n]*)|\bPromise\.reject\(/g,
    )) {
      const thrown = (match[1] ?? '').trim().replace(/;$/, '')
      if (match[0].startsWith('throw')) {
        if (caught.has(thrown)) continue
        if (bug && /^new (Error|TypeError|RangeError)\(/.test(thrown)) continue
      }
      out.push(PatternRules.lineAt(code, match.index))
    }

    return out
  }

  /** The line (1-based) of `index` in `text`. */
  static lineAt(text: string, index: number): number {
    return text.slice(0, index).split('\n').length
  }

  /** The exported class of a controller or use-case that the path does not name. */
  static misnamedClass(file: SourceFile): ReadonlyArray<number> {
    const path = PatternRules.action(file.path)
    if (!path) return []
    const code = PatternRules.uncommented(file.text)
    const declaration = /export\s+default\s+class\s+(\w+)/.exec(code)
    if (!declaration) return []
    const names = PatternRules.classNames(
      path,
      PatternRules.classSuffix(file.path),
    )
    if (names.includes(declaration[1] ?? '')) return []

    return [PatternRules.lineAt(code, declaration.index)]
  }

  /** The `InternalServerError` codes of a use-case that do not carry its module, resource and action. */
  static misnamedErrorCodes(file: SourceFile): ReadonlyArray<number> {
    const path = PatternRules.action(file.path)
    if (!path) return []
    const accepted = PatternRules.errorCodes(path)
    const code = PatternRules.uncommented(file.text)
    const out: number[] = []
    for (const match of code.matchAll(
      /InternalServerError\([\s\S]*?,\s*'([A-Z0-9_]+)'/g,
    )) {
      if (!accepted.includes(match[1] ?? ''))
        out.push(PatternRules.lineAt(code, match.index))
    }

    return out
  }

  /**
   * The log tags of a use-case that are not `[<module>/<resource> > <action>]` of its folder: a tag
   * without the module (`[posts > show]`) is one of them.
   */
  static misnamedLogTags(file: SourceFile): ReadonlyArray<number> {
    const path = PatternRules.action(file.path)
    if (!path) return []
    const expected = `[${path.module}/${path.resource} > ${path.action}]`
    const code = PatternRules.uncommented(file.text)
    const out: number[] = []
    for (const match of code.matchAll(/'(\[[a-z0-9/-]+ > [a-z0-9-]+\])/g)) {
      if (match[1] !== expected)
        out.push(PatternRules.lineAt(code, match.index))
    }

    return out
  }

  /**
   * The skeleton of a use-case (`backend.md` §4.2): `type Response = Either<...>` always, and
   * `type Payload` when `execute` receives something. A template-method subclass inherits both
   * from its base (`_shared.<theme>.base.ts`).
   */
  static useCaseShape(
    file: SourceFile,
    part: 'Payload' | 'Response',
  ): ReadonlyArray<number> {
    if (!PatternRules.action(file.path)) return []
    const code = PatternRules.uncommented(file.text)
    if (/export\s+default\s+class\s+\w+\s+extends\s/.test(code)) return []
    if (part === 'Response')
      return PatternRules.whole(!/^type Response = Either</m.test(code))
    const execute = /async execute\(([^)]*)\)/.exec(code)
    if (!execute || !(execute[1] ?? '').trim()) return []
    if (/^type Payload\b/m.test(code)) return []

    return [PatternRules.lineAt(code, execute.index)]
  }

  /** A field of the use-case `Payload` that is the `actor` under another name (`backend.md` §4.3). */
  static renamedActor(file: SourceFile): ReadonlyArray<number> {
    if (!PatternRules.action(file.path)) return []
    const code = PatternRules.uncommented(file.text)
    const start = code.search(/^type Payload\b/m)
    if (start < 0) return []
    const end = code.indexOf('\n\n', start)
    let payload = code.slice(start)
    if (end >= 0) payload = code.slice(start, end)
    const match =
      /\b(user|userId|createdBy|ownerId|currentUser|author|authorId)\??\s*:/.exec(
        payload,
      )
    if (!match) return []

    return [PatternRules.lineAt(code, start + match.index)]
  }

  /** The name of the JSX tag whose attribute list holds `index`, or `''`. */
  private static openingTag(code: string, index: number): string {
    let depth = 0
    for (let at = index - 1; at >= 0; at -= 1) {
      const char = code.charAt(at)
      if (char === '}') depth += 1
      else if (char === '{' && depth > 0) depth -= 1
      else if (
        char === '<' &&
        depth === 0 &&
        /[A-Za-z]/.test(code.charAt(at + 1))
      )
        return /^[\w.]+/.exec(code.slice(at + 1))?.[0] ?? ''
    }
    return ''
  }

  /**
   * Every `vine.string()` of `source` with its line and its whole chain, the password left out.
   * Exempt by design: the password (key or method named `password`, `passwordConfirmation`,
   * `currentPassword`), which reaches the hash as typed and whose ceiling is `Rule.password()`'s.
   * The rich text document has no `vine.string()` (`Rule.richText()` is an object rule). The chain is
   * read through its balanced `.call(...)` segments, across lines.
   * shortcut: regex plus a paren scan, not AST; a chain built by a variable escapes, upgrade to the
   * TypeScript AST when one does.
   */
  private static stringChains(source: string): ReadonlyArray<{
    readonly line: number
    readonly chain: string
    /** The methods of the chain itself, each with its argument: a call inside a callback is not one. */
    readonly calls: ReadonlyArray<{
      readonly name: string
      readonly args: string
    }>
  }> {
    // The kit's JSDoc quotes `vine.string()` in prose.
    const text = PatternRules.uncommented(source)
    const out: Array<{
      line: number
      chain: string
      calls: Array<{ name: string; args: string }>
    }> = []
    for (const match of text.matchAll(/\bvine\s*\.\s*string\s*\(\)/g)) {
      const start = match.index
      const before = text.slice(0, start)
      const key = /(\w+):\s*$/.exec(before.split('\n').slice(-1)[0] ?? '')?.[1]
      const method = [...before.matchAll(/static\s+(\w+)\s*\(/g)].pop()?.[1]
      if (
        /^(password|passwordConfirmation|currentPassword)$/i.test(
          key ?? method ?? '',
        )
      )
        continue
      let index = start + match[0].length
      const calls: Array<{ name: string; args: string }> = []
      for (;;) {
        const next = /^\s*\.\s*(\w+)\s*\(/.exec(text.slice(index))
        if (!next) break
        index += next[0].length
        const open = index
        for (let depth = 1; depth > 0 && index < text.length; index += 1) {
          if (text[index] === '(') depth += 1
          if (text[index] === ')') depth -= 1
        }
        calls.push({ name: next[1] ?? '', args: text.slice(open, index - 1) })
      }
      out.push({
        line: before.split('\n').length,
        chain: text.slice(start, index),
        calls,
      })
    }
    return out
  }

  /**
   * Lines with a `vine.string()` whose chain has no `.trim()`. The body parser does not trim
   * (DECISIONS.md #402), so the text field trims in its own rule. A `.uuid()` field is exempt: its
   * format already refuses an edge space. The rich text document's text nodes keep their spaces.
   */
  static untrimmedStrings(source: string): ReadonlyArray<number> {
    return PatternRules.stringChains(source)
      .filter(
        ({ calls }) =>
          !calls.some(
            ({ name, args }) =>
              name === 'trim' ||
              name === 'uuid' ||
              // The normalize-then-check pair (`Rule.cpf()`, `Rule.cep()`...) trims inside its
              // own `parse`: the value that reaches the rules is already trimmed.
              (name === 'parse' && /\(\s*\w+\.trim\(\)\s*\)/.test(args)),
          ),
      )
      .map(({ line }) => line)
  }

  /**
   * Lines with a `vine.string()` whose chain has no ceiling (backend.md §4.4, "Todo texto tem
   * teto"; DECISIONS.md #929). Without one, a value larger than the column crosses validation and
   * becomes a 500 in the database, and an anonymous form stores megabytes per request. Bounded:
   * `.maxLength()`, `.fixedLength()`, the formats whose own grammar has a size (`.uuid()`,
   * `.ulid()`, and `.email()`, whose check refuses a local part over 64 and a domain over 255
   * characters by default), a closed list (`.in()`), a pattern (`.regex()`, the `pattern` the
   * meta-spec of `core/validator.unit.spec.ts` accepts too) and the normalize-then-check pair,
   * `.parse()` plus the format rule of a document in `.use()` (`cepRule()`, `cpfRule()`,
   * `cnpjRule()`: the ceiling is the pattern after `parse`). Only a method of the chain itself counts:
   * a `.maxLength()` inside a `.parse()` callback bounds nothing. Exempt as in `stringChains`: the
   * password and the rich text.
   */
  static unboundedStrings(source: string): ReadonlyArray<number> {
    const bounded = new Set([
      'maxLength',
      'fixedLength',
      'uuid',
      'ulid',
      'email',
      'in',
      'regex',
    ])
    const formatRule = /^\s*(cep|cpf|cnpj)Rule\s*\(/

    return PatternRules.stringChains(source)
      .filter(({ calls }) => {
        if (calls.some(({ name }) => bounded.has(name))) return false
        const normalized =
          calls.some(({ name }) => name === 'parse') &&
          calls.some(
            ({ name, args }) => name === 'use' && formatRule.test(args),
          )
        return !normalized
      })
      .map(({ line }) => line)
  }

  /** What in an action's own text answers a conflict, called or spelled. */
  private static readonly CONFLICT =
    /HTTPException\s*\.\s*Conflict\s*\(|\.\s*(status\s*\(\s*409\s*\)|conflict\s*\()|\b[A-Z0-9_]*_(ALREADY_(EXISTS|REGISTERED|IN_USE|TAKEN)|IN_USE|TAKEN)\b|\b[A-Z]\w*\s*\.\s*\w*(Taken|AlreadyExists|AlreadyRegistered|InUse)\s*\(/

  /**
   * The `Class.method` pairs of the `features/_shared.*.ts` files whose static method answers a
   * conflict (`CustomerRefusal.emailTaken` returns `HTTPException.Conflict`): the refusal the action
   * imports is where its 409 lives (`_shared.<x>-refusal.ts`, backend.md §1.2).
   * shortcut: a method is the text from its `static name(` to the next `static`; upgrade to the AST
   * when a refusal file holds something else between two methods.
   */
  static conflictingRefusals(
    files: ReadonlyArray<SourceFile>,
  ): ReadonlyMap<string, ReadonlyArray<string>> {
    const out = new Map<string, Array<string>>()
    for (const file of files) {
      const base = /\/(_shared\.[\w.-]+)\.ts$/.exec(file.path)?.[1]
      if (!base || !file.path.startsWith('backend/app/features/')) continue
      if (SPEC.test(file.path)) continue
      const code = PatternRules.uncommented(file.text)
      const owner = /export\s+(?:default\s+)?class\s+(\w+)/.exec(code)?.[1]
      if (!owner) continue
      const methods = code.split(/(?=\bstatic\s+\w+\s*\()/)
      for (const method of methods) {
        const name = /^static\s+(\w+)\s*\(/.exec(method)?.[1]
        if (!name || !PatternRules.CONFLICT.test(method)) continue
        out.set(base, [...(out.get(base) ?? []), `${owner}.${name}`])
      }
    }
    return out
  }

  /**
   * Lines of a public sign-up action that answer a conflict (backend.md §4.10, "Sem enumeração de
   * conta"; DECISIONS.md #930): an e-mail or phone already in use does not answer 409 to whoever has
   * no session, or the sign-up is an oracle of accounts. Read: the `HTTPException.Conflict(` factory,
   * a `409` status set by hand, a code of the `*_ALREADY_EXISTS`/`*_TAKEN` family (quoted or as a
   * constant), a refusal call named `X.<field>Taken(` and any call of a conflicting method of the
   * `_shared.*.ts` the action imports (`refusals`, from `conflictingRefusals`). The answer is the one
   * of the success, and the notice goes to the owner's inbox. Comments are blanked, so the line that
   * explains why there is no 409 is not read as one.
   */
  static signupConflicts(
    source: string,
    refusals: ReadonlyMap<string, ReadonlyArray<string>> = new Map(),
  ): ReadonlyArray<number> {
    const code = PatternRules.uncommented(source)
    const imported = [
      ...code.matchAll(/from\s+['"][^'"]*\/(_shared\.[\w.-]+)['"]/g),
    ]
      .flatMap((match) => refusals.get(match[1] ?? '') ?? [])
      .map((pair) => pair.replace('.', '\\s*\\.\\s*'))
    if (imported.length === 0)
      return PatternRules.matching(code, PatternRules.CONFLICT)

    return PatternRules.matching(
      code,
      new RegExp(
        `${PatternRules.CONFLICT.source}|\\b(${imported.join('|')})\\s*\\(`,
      ),
    )
  }

  /**
   * The rule of the public sign-up without 409, built over the whole tree because the refusal the
   * action calls lives in another file. The action is found by folder: `sign-up`, `sign-up-<x>`, `register`,
   * `registration` or `registrations`, in any module, as a controller or a use-case.
   */
  static signupConflict(files: ReadonlyArray<SourceFile>): Rule {
    const refusals = PatternRules.conflictingRefusals(files)

    return {
      id: 'signup-conflict',
      section: 'backend.md §4.10 (DECISIONS.md #930)',
      message:
        'a public sign-up never answers 409 or `*_ALREADY_EXISTS` to an anonymous caller: it is an oracle of accounts; an e-mail or phone in use answers like the success and the notice goes to the owner of the e-mail',
      scope:
        /^backend\/app\/features\/(.+\/)?(sign-?up[\w-]*|register|registrations?)\/.+\.(controller|use-case)\.ts$/,
      exclude: SPEC,
      // The folder picks the candidate; it is an account action only when it reaches the user
      // (`#repositories/user/` or `#domain/user/`): an event registration of the storefront is not.
      lines: (file) => {
        if (!/from\s+['"]#(repositories|domain)\/user\//.test(file.text))
          return []
        return PatternRules.signupConflicts(file.text, refusals)
      },
    }
  }

  /**
   * Lines that name MinIO where production reads them (tooling.md §8.4). MinIO is the local test
   * bucket of `backend/docker-compose.yml`, built from `backend/infra/minio/`; production is S3 or R2
   * behind `STORAGE_ENDPOINT`, so code that names MinIO depends on the test bucket. A
   * `Dockerfile-production` never names it, comment included. In code, a comment about the local
   * environment ("MinIO in dev and in the e2e") is allowed: a line that opens with `//`, `/*` or `*`,
   * and the ` // ...` that ends a line, are left out. JSON has no comment, so any mention counts.
   * shortcut: the comment is found per line, not by the TS AST; a block comment whose lines do not
   * open with `*` escapes, upgrade to the AST when one does.
   */
  static minioMentions(file: SourceFile): ReadonlyArray<number> {
    // Letter boundaries, not `\b`: `_` and digits stay boundaries (`MINIO_ENDPOINT`), while a
    // word that merely contains the letters ("dominio", Spanish for domain) is not a mention.
    const name = /(?<!\p{L})minio(?!\p{L})/iu
    if (file.path.endsWith('Dockerfile-production'))
      return PatternRules.matching(file.text, name)
    const out: number[] = []
    file.text.split('\n').forEach((line, index) => {
      // `(^|\s)` keeps the `//` of a URL (`http://minio:9000`), which is code, in the line.
      const code = line.replace(/(^|\s)\/\/.*$/, '')
      if (/^\s*(\/\*|\*)/.test(code)) return
      if (name.test(code)) out.push(index + 1)
    })
    return out
  }

  /**
   * The words that mark a field a public sign-up must not ask for (DECISIONS.md #799): document,
   * contact beyond the e-mail, address, payment and personal data. The key is split into words
   * (`pixKey` is `pix` + `key`, `emailAddress` is `email` + `address`), so `address` in a longer name
   * is found and a name that merely contains the letters is not. English only: field names are
   * English (`typescript.md` §12). `phone` itself is allowed, alone or next to `email`
   * (`sensitiveSignupHits`): the login is e-mail and/or phone, at least one of the two, since the kit
   * accepts both (DECISIONS.md #396). `whatsapp`, `ownerPhone` and the rest stay refused.
   */
  static readonly SENSITIVE_SIGNUP_WORDS: ReadonlySet<string> = new Set([
    'cpf',
    'cnpj',
    'rg',
    'document',
    'passport',
    'tax',
    'phone',
    'telephone',
    'mobile',
    'whatsapp',
    'pix',
    'bank',
    'agency',
    'iban',
    'address',
    'street',
    'zip',
    'postal',
    'cep',
    'birth',
    'mother',
    'father',
    'photo',
    'avatar',
  ])

  /** The words of a field name: `taxId` and `tax_id` are `tax`, `id`. */
  static words(field: string): ReadonlyArray<string> {
    return field
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .split(/[^A-Za-z0-9]+/)
      .filter(Boolean)
      .map((word) => word.toLowerCase())
  }

  /**
   * The body of `export const <name> = vine.create(...)`, with its first line, or `null` when the
   * file has no such validator. Comments are blanked (line count kept) so the JSDoc that explains
   * why a field is absent is not read as the field.
   * shortcut: a paren scan, not the TS AST; a string holding `(` escapes, upgrade to the AST then.
   */
  private static validatorBody(
    text: string,
    name: string,
  ): { readonly body: string; readonly firstLine: number } | null {
    const code = PatternRules.uncommented(text)
    const declaration = new RegExp(
      `export\\s+const\\s+${name}\\s*=\\s*(?:vine\\s*\\.\\s*create|z\\s*\\.\\s*(?:strict)?[oO]bject)\\s*\\(`,
    ).exec(code)
    if (!declaration) return null
    const start = declaration.index + declaration[0].length
    let index = start
    for (let depth = 1; depth > 0 && index < code.length; index += 1) {
      if (code[index] === '(') depth += 1
      if (code[index] === ')') depth -= 1
    }

    return {
      body: code.slice(start, index),
      firstLine: code.slice(0, start).split('\n').length,
    }
  }

  /** Whether `text` declares the validator `name`: `vine.create` (backend) or `z.object` (shared, Zod). */
  static declaresValidator(text: string, name: string): boolean {
    return PatternRules.validatorBody(text, name) !== null
  }

  /**
   * The sensitive fields of the listed public sign-up validators, at any depth of the schema, with
   * their line. The list is the project's (`PUBLIC_SIGNUP_VALIDATORS` in
   * `scripts/pattern-check.config.ts`): the check does not guess which route is a sign-up.
   *
   * Exception (DECISIONS.md #396, #799): a field named exactly `phone` passes, with or without
   * `email`, because the login is e-mail and/or phone (at least one) and the sign-up may ask for
   * either. Any other phone field (`ownerPhone`, `whatsapp`) is profile data and is refused.
   */
  static sensitiveSignupHits(
    text: string,
    validators: ReadonlyArray<string>,
  ): ReadonlyArray<{ readonly line: number; readonly field: string }> {
    const out: Array<{ line: number; field: string }> = []
    for (const name of validators) {
      const found = PatternRules.validatorBody(text, name)
      if (!found) continue
      const declared = found.body.split('\n').map((line, index) => ({
        line: found.firstLine + index,
        field: /^\s*['"]?([A-Za-z_]\w*)['"]?\s*:/.exec(line)?.[1],
      }))
      for (const { line, field } of declared) {
        if (!field) continue
        if (field === 'phone') continue
        if (
          PatternRules.words(field).some((word) =>
            PatternRules.SENSITIVE_SIGNUP_WORDS.has(word),
          )
        )
          out.push({ line, field })
      }
    }

    return out
  }

  /**
   * The rule of the public sign-up minimum for the validators the project listed; no list, no rule
   * (a project without a public sign-up has nothing to check).
   */
  static publicSignup(validators: ReadonlyArray<string>): ReadonlyArray<Rule> {
    if (validators.length === 0) return []

    return [
      {
        id: 'public-signup-minimum',
        section: 'backend.md §4.16 (DECISIONS.md #799)',
        message:
          'a public sign-up asks only for the minimum (name, e-mail, password, consents, and the business name and city when it creates a business): document, address, Pix key, bank and birth data are completed after the login, on the profile page; the phone is allowed only as the `phone` login identifier, alone or with the e-mail',
        scope:
          /^(backend\/app\/validators|shared\/src\/validators)\/.+\.validator\.ts$/,
        exclude: SPEC,
        lines: (file) =>
          PatternRules.sensitiveSignupHits(file.text, validators).map(
            (hit) => hit.line,
          ),
        detail: (file, line) =>
          PatternRules.sensitiveSignupHits(file.text, validators)
            .filter((hit) => hit.line === line)
            .map((hit) => `\`${hit.field}\``)
            .join(', '),
      },
    ]
  }

  static readonly CATALOG: ReadonlyArray<Rule> = [
    {
      id: 'index-barrel',
      section: 'architecture.md §3 (DECISIONS.md #319)',
      message:
        'no `index.ts`: import the exact file; a barrel defeats tree shaking and hides cycles',
      // `routes/**/index.tsx` is a route file (TanStack file routing, architecture.md tree), not a barrel.
      scope: /^(backend\/app\/|frontend\/src\/(?!routes\/))(.+\/)?index\.tsx?$/,
      lines: () => [1],
    },
    {
      id: 'shared-no-vine',
      section: 'architecture.md §9',
      message:
        '`shared/` never imports `@vinejs/vine`: its schemas are Zod, read by both sides',
      scope: /^shared\/src\/.+\.ts$/,
      lines: (file) => PatternRules.matching(file.text, /from '@vinejs\/vine/),
    },
    {
      id: 'env-outside-config',
      section: 'domain.md §11.1 (DECISIONS.md #314)',
      doc: ['adonisjs#1'],
      message:
        'ENV is read only in `config/`: export the value from `config/<name>.ts` and import it',
      scope: /^backend\/(app|providers|start|commands)\/.+\.ts$/,
      exclude: /^backend\/start\/env\.ts$|\.spec\.ts$/,
      lines: (file) =>
        PatternRules.matching(file.text, /from '#start\/env'|\bprocess\.env\b/),
    },
    {
      id: 'tenant-scope-declaration',
      section: 'backend.md §4.14 (DECISIONS.md #1012, #1013)',
      message:
        '`TenantScope.system`/`of` and `JobDispatch` are declared only outside a request: `commands/`, `database/`, `app/jobs/` and the tests; no alias, index or destructuring of `TenantScope`',
      scope: /^backend\/.+\.ts$/,
      // `core/tenant-scope.ts` names the calls in its error message, and `scripts/` (this rule) in
      // its pattern; neither runs in a request.
      exclude:
        /^backend\/(commands|database|app\/jobs|tests|scripts)\/|^backend\/app\/core\/tenant-scope\.ts$|\.spec\.ts$/,
      lines: (file) =>
        PatternRules.matchingAcross(
          PatternRules.code(file.text),
          PatternRules.TENANT_SCOPE_DECLARATION,
        ),
    },
    {
      id: 'async-context-outside-core',
      section: 'backend.md §4.14 (DECISIONS.md #1013)',
      message:
        "the async context is `core/`'s: no `runOutsideContext`, `AsyncLocalStorage`, `AsyncResource`/`EventEmitterAsyncResource` nor `Reflect` over `TenantScope`/`JobDispatch` elsewhere",
      scope: /^backend\/.+\.ts$/,
      // `scripts/` names them in this rule's pattern; the specs may build a context to test one.
      exclude: /^backend\/(app\/core|scripts|tests)\/|\.spec\.ts$/,
      lines: (file) =>
        PatternRules.matchingAcross(
          PatternRules.code(file.text),
          PatternRules.ASYNC_CONTEXT_BYPASS,
        ),
    },
    {
      id: 'spec-seam-outside-spec',
      section: 'backend.md §4.14 (DECISIONS.md #1013)',
      message:
        "`dispatchingWith` swaps a job's queue for a fake: only a spec or `tests/` calls it, never the application",
      scope: /^backend\/.+\.ts$/,
      // `scripts/` names it in this rule's pattern.
      exclude: /^backend\/(tests|scripts)\/|\.spec\.ts$/,
      lines: (file) =>
        PatternRules.matchingAcross(
          PatternRules.code(file.text),
          PatternRules.SPEC_SEAM,
        ),
    },
    {
      id: 'request-logger',
      section: 'backend.md §4 (DECISIONS.md #314)',
      doc: ['adonisjs#76'],
      message:
        'a feature logs through `HttpContext.getOrFail().logger`, which carries the request id; a repository does not log',
      scope: /^backend\/app\/(features|repositories)\/.+\.ts$/,
      exclude: SPEC,
      lines: (file) =>
        PatternRules.matching(
          file.text,
          /from '@adonisjs\/core\/services\/logger'/,
        ),
    },
    {
      id: 'refusal-name',
      section: 'architecture.md §3',
      message:
        'a refusal translator is `_shared.<resource>-refusal.ts` (singular), over `_shared.refusal.base.ts`',
      scope: /^backend\/app\/features\/.*refusal[^/]*\.ts$/,
      exclude: SPEC,
      lines: (file) =>
        PatternRules.whole(
          !/^_shared\.([a-z0-9-]+-)?refusal(\.base)?\.ts$/.test(
            PatternRules.basename(file.path),
          ),
        ),
    },
    {
      id: 'spec-name',
      section: 'architecture.md §8',
      message:
        'a spec is `<name>.unit.spec.ts` or `<name>.e2e.spec.ts`, named after the file it covers without the role suffix',
      scope: /^backend\/.+\.spec\.ts$/,
      lines: (file) =>
        PatternRules.whole(
          !/\.(unit|e2e)\.spec\.ts$/.test(file.path) ||
            /\.(entity|service)\.(unit|e2e)\.spec\.ts$/.test(file.path),
        ),
    },
    {
      id: 'route-name',
      section: 'openapi.md §1',
      message:
        'a route name is `<module>.<resource>.<action>`, the same path as the feature folder',
      scope: /^backend\/start\/routes\.ts$/,
      lines: (file) => {
        const out: number[] = []
        file.text.split('\n').forEach((line, index) => {
          for (const match of line.matchAll(/\.as\('([^']+)'\)/g)) {
            if (
              !/^[a-z][a-z-]*\.[a-z][a-z-]*\.[a-z][a-z-]*$/.test(match[1] ?? '')
            )
              out.push(index + 1)
          }
        })
        return out
      },
    },
    {
      id: 'rollbacks-in-production',
      section: 'backend.md §3',
      doc: ['lucid#4'],
      message:
        '`config/database.ts` sets `migrations.disableRollbacksInProduction: true`',
      scope: /^backend\/config\/database\.ts$/,
      lines: (file) =>
        PatternRules.whole(
          !/disableRollbacksInProduction:\s*true/.test(file.text),
        ),
    },
    {
      id: 'or-fail',
      section: 'backend.md §4',
      message:
        '`*OrFail()` is a throw: the repository returns `null` and the use-case decides',
      scope: /^backend\/app\/.+\.ts$/,
      exclude: SPEC,
      // `HttpContext.getOrFail()` is the request logger's way in (`request-logger`, backend.md §4.2,
      // _doc-lib/adonisjs.md#guides/basics/http-context), not an ORM lookup that throws 404 as 500.
      // `getUserOrFail()` is the auth API: the doc reads the user through it and a guard implements
      // it as part of `GuardContract` (_doc-lib/adonisjs.md#guides/auth/custom-auth-guard).
      lines: (file) =>
        PatternRules.matching(
          file.text,
          /(?<!HttpContext\.)\b(?!getUserOrFail\()\w+OrFail\(/,
        ),
    },
    {
      id: 'shared-impure',
      section: 'architecture.md §3 (backend.md §4.9)',
      message:
        '`_shared.<theme>.ts` is a pure function: no model, `db` or `drive` as a value',
      scope: /^backend\/app\/features\/(.+\/)?_shared\.[a-z0-9-]+\.ts$/,
      exclude: /\.base\.ts$|-?refusal\.ts$/,
      lines: (file) =>
        PatternRules.matching(
          file.text,
          /^import (?!type )[^\n]*from '(#models\/|@adonisjs\/lucid\/services\/db|@adonisjs\/drive)/,
        ),
    },
    {
      id: 'common-prefix',
      section: 'i18n.md §4 (DECISIONS.md #359)',
      message:
        '`common_*` messages belong to `components/common/`; a screen uses its own prefix',
      scope: /^frontend\/src\/.+\.tsx?$/,
      exclude:
        /^frontend\/src\/components\/common\/|^frontend\/src\/paraglide\//,
      lines: (file) => PatternRules.matching(file.text, /\bm\.common_/),
    },
    {
      id: 'kit-import',
      section: 'frontend.md (KIT.md §1 item 7)',
      message:
        'a kit piece takes I/O by prop: no `mutations/`, `queries/` or `#/lib/labels`',
      scope: /^frontend\/src\/components\/common\/.+\.tsx?$/,
      lines: (file) =>
        PatternRules.matching(
          file.text,
          /from '#\/(mutations|queries)\/|from '#\/lib\/labels'/,
        ),
    },
    {
      id: 'query-exact-version',
      section: 'tooling.md §0 (DECISIONS.md #319)',
      doc: ['tanstack-query#2'],
      message:
        '`@tanstack/*query*` at an exact version: the packages move together',
      scope: /^frontend\/package\.json$/,
      lines: (file) =>
        PatternRules.matching(
          file.text,
          /"@tanstack\/[a-z-]*query[a-z-]*":\s*"[\^~]/,
        ),
    },
    {
      id: 'boolean-layout-prop',
      section: 'frontend.md (KIT.md §1 item 6)',
      message:
        'a kit feature turns on by the part present or by a data/variant prop, never by `showX`, `hideX` or `borderX`',
      scope: /^frontend\/src\/components\/common\/.+\.tsx$/,
      // shortcut: regex over the prop type, not AST; a prop declared across lines escapes, upgrade
      // to the TypeScript AST when one does.
      lines: (file) =>
        PatternRules.matching(
          file.text,
          /\b(show|hide|border)[A-Z]\w*\??\s*:\s*boolean/,
        ),
    },
    {
      id: 'raw-interactive-element',
      section: 'frontend.md §6 (DECISIONS.md #366)',
      message:
        'a native interactive element outside `components/ui/`: use the shadcn component or the kit piece',
      scope: /^frontend\/src\/(routes|components\/common)\/.+\.tsx$/,
      exclude: SPEC,
      lines: (file) => PatternRules.rawInteractive(file.text),
    },
    {
      id: 'link-as-button',
      section: 'frontend.md §6 (DECISIONS.md #440)',
      doc: ['base-ui#31', 'shadcn#27'],
      message:
        'a link that looks like a button is a `Link` with `buttonVariants`, never `render={<Link />}` on a `Button`: Base UI forces `role="button"` and erases the link',
      scope: /^frontend\/src\/(routes|components\/common)\/.+\.tsx$/,
      exclude: SPEC,
      lines: (file) => PatternRules.linkAsButton(file.text),
    },
    {
      id: 'vine-string-trim',
      section: 'backend.md §4.4 (DECISIONS.md #402)',
      message:
        'a `vine.string()` text field needs `.trim()`: the body parser no longer trims; only the password and the rich text document go as typed',
      scope: /^backend\/app\/(validators\/.+|core\/validator)\.ts$/,
      exclude: SPEC,
      lines: (file) => PatternRules.untrimmedStrings(file.text),
    },
    {
      id: 'unbounded-string',
      section: 'backend.md §4.4 (DECISIONS.md #929)',
      message:
        'every text field has a ceiling: a `vine.string()` needs `.maxLength()` (or `.fixedLength()`, `.uuid()`, `.in()`), or a value larger than the column is a 500 and an anonymous form stores megabytes; only the password and the rich text document are exempt',
      scope: /^backend\/app\/(validators\/.+|core\/validator)\.ts$/,
      exclude: SPEC,
      lines: (file) => PatternRules.unboundedStrings(file.text),
    },
    {
      id: 'minio-outside-local',
      section: 'tooling.md §8.4 (DECISIONS.md #771)',
      message:
        'MinIO is the local test bucket (`backend/docker-compose.yml`, `backend/infra/minio/`): production code and `Dockerfile-production` reach S3 or R2 through `STORAGE_*` and never name MinIO; only a comment about the local environment may',
      // What runs or ships in production: the three packages, the Dockerfiles included (`PatternCheck.read`).
      // Out by definition, because they are test or local tooling and never serve production: specs,
      // `backend/tests/`, `frontend/e2e/`, the `scripts/` of each app (this rule names MinIO to find
      // it) and the compose with `infra/minio/`, which are where MinIO lives.
      scope: /^(backend|frontend|shared)\//,
      exclude:
        /\.spec\.tsx?$|\.test\.tsx?$|^backend\/(tests|scripts|infra\/minio)\/|^frontend\/(e2e|scripts)\/|^backend\/docker-compose\.yml$/,
      lines: (file) => PatternRules.minioMentions(file),
    },
    // The backend layers (DECISIONS.md #890): what backend.md §10 says `pattern:check` refuses,
    // with the ids of the lowcodejs where it has the rule and of the adacaibs, where it came from.
    {
      id: 'action-in-folder',
      section: 'backend.md §1.2',
      message:
        'an action is a folder: `app/features/<module>/<resource>/<action>/<action>.{controller,use-case}.ts`',
      scope: ACTION,
      // The liveness probe has no module nor resource (`architecture.md` §7).
      exclude: /^backend\/app\/features\/health-check\.controller\.ts$/,
      lines: (file) => PatternRules.whole(!PatternRules.action(file.path)),
    },
    {
      id: 'class-from-path',
      section: 'backend.md §3',
      message:
        'the class derives from the path: `<Module><Resource><Action>Controller` or `UseCase`, resource in the singular',
      scope: ACTION,
      lines: (file) => PatternRules.misnamedClass(file),
      detail: (file) => {
        const path = PatternRules.action(file.path)
        if (!path) return ''
        const names = PatternRules.classNames(
          path,
          PatternRules.classSuffix(file.path),
        )
        return `expected \`${names.join('` or `')}\``
      },
    },
    {
      id: 'code-500',
      section: 'backend.md §3',
      message:
        'the 500 code is `<MODULE>_<RESOURCE>_<ACTION>_ERROR`, always with the module',
      scope: USE_CASE,
      lines: (file) => PatternRules.misnamedErrorCodes(file),
      detail: (file) => {
        const path = PatternRules.action(file.path)
        if (!path) return ''
        return `expected \`${PatternRules.errorCodes(path).join('` or `')}\``
      },
    },
    {
      id: 'log-tag',
      section: 'backend.md §3',
      message:
        'the use-case log tag is `[<module>/<resource> > <action>]`, resource as the folder; an intermediate step goes in a bracket of its own',
      scope: USE_CASE,
      lines: (file) => PatternRules.misnamedLogTags(file),
    },
    {
      id: 'use-case-without-response',
      section: 'backend.md §4.2',
      message: 'declare `type Response = Either<HTTPException, T>` at the top',
      scope: USE_CASE,
      lines: (file) => PatternRules.useCaseShape(file, 'Response'),
    },
    {
      id: 'use-case-without-payload',
      section: 'backend.md §4.2',
      message:
        '`execute` receives a `type Payload` declared at the top: the validator type used directly has nowhere to receive `actor`',
      scope: USE_CASE,
      lines: (file) => PatternRules.useCaseShape(file, 'Payload'),
    },
    {
      id: 'actor-renamed',
      section: 'backend.md §4.3',
      message:
        'whoever acts is `actor` in the `Payload`: `user`, `userId`, `createdBy`, `ownerId` or `author` escape the `(actor, target)` policy',
      scope: USE_CASE,
      lines: (file) => PatternRules.renamedActor(file),
    },
    {
      id: 'actor-as-id',
      section: 'backend.md §4.3',
      message:
        '`actor` is the `Actor` the authentication middleware builds (`ctx.actor`), never its id: the policy receives `(actor, target)` and reads `roles` and `teamId` without a new query',
      scope: USE_CASE,
      lines: (file) =>
        PatternRules.matching(
          PatternRules.uncommented(file.text),
          /\bactor\??\s*:\s*(?:string|number)\b/,
        ),
    },
    {
      id: 'local-pagination-constant',
      section: 'backend.md §4.5',
      message:
        'the page default is `PAGINATION` of the shared package and the page validator, never a constant redeclared per action',
      scope: /^backend\/app\/features\/.+\.ts$/,
      exclude: SPEC,
      lines: (file) =>
        PatternRules.matching(
          PatternRules.uncommented(file.text),
          /^\s*(?:export\s+)?const\s+(?:DEFAULT_)?(?:PAGE|PER_PAGE|PAGE_SIZE)\s*=/,
        ),
    },
    {
      id: 'throw-in-use-case',
      section: 'backend.md §4.2',
      message:
        'a business failure is `left(HTTPException...)`, never `throw` nor `Promise.reject`: the use-case only rethrows the error its `catch` caught',
      scope: USE_CASE,
      lines: (file) => PatternRules.disallowedThrows(file.text, false),
    },
    {
      id: 'throw-in-repository',
      section: 'backend.md §4.2',
      message:
        'a repository returns `null` or the contract result; it throws only a bug (`new Error`) or the error its `catch` caught, never an `HTTPException`, a domain fact or `Promise.reject`',
      scope: /^backend\/app\/repositories\/.+\.ts$/,
      exclude: SPEC,
      lines: (file) => PatternRules.disallowedThrows(file.text, true),
    },
    {
      id: 'raw-input-in-controller',
      section: 'backend.md §4.1',
      message:
        'one way to read the input: `request.validateUsing(<Validator>)`, never `request.body()`, `all()`, `input()` nor `validate()` over them',
      scope: CONTROLLER,
      lines: (file) =>
        PatternRules.matching(
          PatternRules.uncommented(file.text),
          /(?<!\.\.\.\s*(context|ctx)\.)\brequest\.(body|all|input)\(|\.validate\(\s*(context|ctx)\.request\b/,
        ),
    },
    {
      id: 'raw-body-spread',
      section: 'backend.md §4.1',
      message:
        'spreading the raw request into the payload is mass assignment: the use-case receives only what the validator returned',
      scope: CONTROLLER,
      lines: (file) =>
        PatternRules.matching(
          PatternRules.uncommented(file.text),
          /\.\.\.\s*(context|ctx)\.(request\.(body|all|qs|input)\(|params\b)/,
        ),
    },
    {
      id: 'policy-outside-use-case',
      section: 'backend.md §4.6',
      message:
        'the policy is checked in the controller through `ctx.bouncer.with(Policy)`, never imported by the use-case',
      scope: USE_CASE,
      lines: (file) =>
        PatternRules.matching(
          PatternRules.uncommented(file.text),
          /from '#policies\//,
        ),
    },
    {
      id: 'trash-filter',
      section: 'backend.md §4.8',
      message:
        "the trash filter is the model scope (`withScopes((scopes) => scopes.notDeleted())`), never a hand-written `whereNull('deletedAt')`",
      scope: /^backend\/(app|database|commands)\/.+\.ts$/,
      // The model is where the scope writes the filter, once; a data migration has no model to
      // carry it (DECISIONS.md #377).
      exclude:
        /^backend\/app\/models\/|^backend\/database\/migrations\/|\.spec\.ts$/,
      lines: (file) =>
        PatternRules.matching(
          PatternRules.uncommented(file.text),
          /where(Not)?Null\(\s*'(deletedAt|deleted_at|[a-z_]+\.(deletedAt|deleted_at))'/,
        ),
    },
    {
      id: 'vine-banned',
      section: 'backend.md §4.4',
      message:
        '`vine`, `Infer` and `FieldContext` come from `#core/validator`, the configured instance (messages, trim, dates), never from `@vinejs/vine` nor its subpaths',
      scope:
        /^backend\/(app|start|config|providers|commands|database)\/.+\.ts$/,
      // The package and every subpath (`@vinejs/vine/types` included), in an import of any shape or a
      // re-export: the `from` line of a multi-line import carries the specifier.
      exclude: /^backend\/app\/core\/validator\.ts$|\.spec\.ts$/,
      lines: (file) =>
        PatternRules.matching(
          PatternRules.uncommented(file.text),
          /\bfrom\s*['"]@vinejs\/vine(\/[^'"]*)?['"]|\bimport\(\s*['"]@vinejs\/vine/,
        ),
    },
    {
      id: 'validator-per-resource',
      section: 'backend.md §3',
      message:
        'a VineJS schema lives in `app/validators/<module>/<resource>.validator.ts`; controller, use-case and service declare none (a job validates its own payload, backend.md §4.12)',
      scope: /^backend\/app\/.+\.ts$/,
      // A job's payload is not a request: it has no Zod pair in `shared/` and is validated in the
      // consumer, the job itself (backend.md §4.12, DECISIONS.md #1295).
      exclude:
        /^backend\/app\/(core\/validator|validators\/[a-z0-9-]+\/[a-z0-9-]+\.validator|jobs\/[a-z0-9-]+\.job)\.ts$|\.spec\.ts$/,
      lines: (file) =>
        PatternRules.matching(
          PatternRules.uncommented(file.text),
          /\bvine\.create\(/,
        ),
    },
  ]

  /** The rules over the whole tree: a missing folder has no file to point at. */
  static readonly TREE: ReadonlyArray<TreeRule> = [
    {
      id: 'required-directory',
      section: 'backend.md §1.1',
      message:
        'a cross-cutting folder of `app/` exists from the start, even empty (`.gitkeep`)',
      // Only an AdonisJS backend: the tree is the one of architecture.md §3.
      paths: (files) => {
        const has = (prefix: string) =>
          files.some((file) => file.path.startsWith(prefix))
        if (!files.some((file) => file.path === 'backend/adonisrc.ts'))
          return []

        return REQUIRED_DIRECTORIES.map((dir) => `backend/app/${dir}/`).filter(
          (dir) => !has(dir),
        )
      },
    },
  ]
}
