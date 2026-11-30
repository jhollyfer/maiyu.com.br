// doclib:check: enforces the decisions of `_doc-lib/<lib>.md` that a text rule can check, reading the
// ```doclib block under "Decisões que a doc impõe" of each library the project declares
// (`_standards/tooling.md` §11, DECISIONS.md #1080). The `_doc-lib/` is the local copy the sync mirrors,
// so nothing here depends on the upstream (`backend.md` §11). No dependency: Node 24 only.
//
//   node scripts/doclib-check.mjs              every tracked file
//   node scripts/doclib-check.mjs --staged     only the staged files, as staged (pre-commit)
//   node scripts/doclib-check.mjs --app=front  only the files of one app folder
//   node scripts/doclib-check.mjs --hook <rel> content on stdin: JSON for the session guard (maiyu-guard),
//                                              `status` and exit code 0 ok, 1 denied (an `error` rule is
//                                              violated), 2 failed (the hook broke), 3 timeout (`--budget=<ms>`,
//                                              10 s by default); the guard refuses the write only on `denied`
//   node scripts/doclib-check.mjs --cite <id>...  JSON with the entry and the official URL of each decision id,
//                                              for a check that points at one (`doc:` in `pattern:check`)
//   --root=<dir> checks another checkout; --doc-lib=<dir> reads the rules from another `_doc-lib/` (upstream
//   trying a new rule against a project before the sync)
//
// Exit 1 when a rule with `severity: "error"` finds something; `warn` lists and passes.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Script } from 'node:vm'

const KINDS = ['import-banned', 'pattern-banned', 'pattern-required', 'dep-banned', 'dep-version', 'json', 'config-pattern']
// Kinds the session guard can judge on one file's new content, before it is written.
const STATIC_KINDS = new Set(['import-banned', 'pattern-banned', 'config-pattern'])
const DEFAULT_FILES = '**/*.{ts,tsx,js,jsx,mjs,cjs}'
const SKIP = /(^|\/)(node_modules|\.git|_doc-lib|_standards|_templates|_templates-code|\.claude|build|dist|\.output|\.adonisjs|\.tanstack|\.nitro|coverage|paraglide|playwright-report|test-results)\/|\.gen\.ts$/
const DECISIONS_HEADING = /^## Decisões que a doc impõe/
const SPECIAL = /["'`/]/g
const QUOTE = /['"]/g
const TEST_FILE = /(^|\/)(tests?|e2e|__tests__)\/|\.(test|spec)\.[cm]?[jt]sx?$/
// `--hook` answers the session guard in one of four states, each with its own exit code, so "the rule is
// violated" is never confused with "the hook itself broke" (DECISIONS.md #1131).
const HOOK_EXIT = { ok: 0, denied: 1, failed: 2, timeout: 3 }
const HOOK_BUDGET_MS = 10000
const BUDGET_SLOT = Symbol.for('doclib.budget')
const BUDGET_SCRIPT = new Script("globalThis[Symbol.for('doclib.budget')]()")

export class Doclib {
  // Glob to RegExp: `**/`, `**`, `*`, `?` and `{a,b}`; matched against the path relative to the app.
  static globToRegExp(glob) {
    let out = ''
    for (let i = 0; i < glob.length; i += 1) {
      const c = glob[i]
      if (c === '*' && glob[i + 1] === '*') {
        if (glob[i + 2] === '/') {
          out += '(?:.*/)?'
          i += 2
        } else {
          out += '.*'
          i += 1
        }
      } else if (c === '*') out += '[^/]*'
      else if (c === '?') out += '[^/]'
      else if (c === '{') out += '(?:'
      else if (c === '}') out += ')'
      else if (c === ',') out += '|'
      else out += c.replace(/[.+^$()|[\]\\]/g, '\\$&')
    }
    return new RegExp(`^${out}$`)
  }

  static matches(glob, path) {
    return [glob].flat().some((one) => Doclib.globToRegExp(one).test(path))
  }

  // One library file: the decisions (id -> title, entry, url) and the parsed ```doclib block.
  static parseLib(lib, text) {
    const lines = text.split('\n')
    const start = lines.findIndex((line) => DECISIONS_HEADING.test(line))
    const decisions = new Map()
    const bullets = []
    let block = null
    let blockError = null
    if (start < 0) return { lib, decisions, bullets, block, blockError }
    let end = lines.length
    for (let i = start + 1; i < lines.length; i += 1) {
      if (/^## /.test(lines[i])) {
        end = i
        break
      }
    }
    for (let i = start + 1; i < end; i += 1) {
      const line = lines[i]
      if (line.trim() === '```doclib' && block === null && blockError === null) {
        const close = lines.findIndex((one, at) => at > i && one.trim() === '```')
        const body = lines.slice(i + 1, close < 0 ? end : close).join('\n')
        try {
          block = JSON.parse(body)
        } catch (error) {
          blockError = `bloco doclib inválido: ${error.message}`
        }
        i = close < 0 ? end : close
        continue
      }
      if (!line.startsWith('- **')) continue
      const id = line.match(/`([a-z0-9-]+#\d+)`\s*$/)?.[1] ?? null
      const title = line.match(/^- \*\*(.+?)\*\*(?:\s|$)/)?.[1] ?? line.slice(4)
      const link = line.match(/\[`#([^`]+)`\]\(([^)\s]+)\)/)
      const decision = { id, title, entry: link?.[1] ?? '', url: link?.[2] ?? '', line: i + 1 }
      bullets.push(decision)
      if (id) decisions.set(id, decision)
    }
    return { lib, decisions, bullets, block, blockError }
  }

  static loadLibs(root, docLib = join(root, '_doc-lib')) {
    const dir = docLib
    if (!existsSync(dir)) return []
    return readdirSync(dir)
      .filter((name) => name.endsWith('.md'))
      .sort()
      .map((name) => Doclib.parseLib(name.slice(0, -3), readFileSync(join(dir, name), 'utf8')))
  }

  // The libraries whose ```doclib block does not parse: a block that does not parse has no rules, so
  // nothing was judged for that library, and both the full run and `--hook` say so instead of passing.
  static broken(libs) {
    return libs.filter((lib) => lib.blockError).map((lib) => `${lib.lib}: ${lib.blockError}`)
  }

  // Comments blanked (same length, newlines kept), and with `strings` also the inside of string literals:
  // one linear pass, so a `//` inside a string is not a comment and no input makes it quadratic.
  static mask(text, { strings = false } = {}) {
    const out = []
    const blank = (part) => part.replace(/[^\n]/g, ' ')
    let i = 0
    while (i < text.length) {
      const c = text[i]
      const d = text[i + 1]
      if (c === '/' && (d === '/' || d === '*')) {
        const close = d === '/' ? text.indexOf('\n', i) : text.indexOf('*/', i + 2)
        const stop = close < 0 ? text.length : close + (d === '*' ? 2 : 0)
        out.push(blank(text.slice(i, stop)))
        i = stop
      } else if (c === '"' || c === "'" || c === '`') {
        let j = i + 1
        while (j < text.length && text[j] !== c && (c === '`' || text[j] !== '\n')) j += text[j] === '\\' ? 2 : 1
        const end = Math.min(j, text.length)
        const body = text.slice(i + 1, end)
        const closed = text[end] === c
        out.push(c, strings ? blank(body) : body, closed ? c : '')
        i = closed ? end + 1 : end
      } else {
        SPECIAL.lastIndex = i + 1
        const next = SPECIAL.exec(text)
        const stop = next ? next.index : text.length
        out.push(text.slice(i, stop))
        i = stop
      }
    }
    return out.join('')
  }

  static maskComments(text) {
    return Doclib.mask(text)
  }

  // Line of each index, by binary search over the newline offsets (one scan per file, not per hit).
  static lines(text) {
    const starts = [0]
    for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) starts.push(at + 1)
    return (index) => {
      let lo = 0
      let hi = starts.length - 1
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1
        if (starts[mid] <= index) lo = mid
        else hi = mid - 1
      }
      return lo + 1
    }
  }

  static lineOf(text, index) {
    return Doclib.lines(text)(index)
  }

  static regex(rule) {
    return new RegExp(rule.regex, `${rule.flags ?? ''}g`.replace(/(.)(?=.*\1)/g, ''))
  }

  // Module specifiers a file imports, with the named bindings of each. No regex spans the clause: each
  // `import`/`export` at a line start looks ahead to its first quote, within a bounded window.
  static imports(text) {
    const found = []
    const quotes = [...text.matchAll(QUOTE)].map((one) => one.index)
    const nextQuote = (from) => {
      let lo = 0
      let hi = quotes.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (quotes[mid] < from) lo = mid + 1
        else hi = mid
      }
      return quotes[lo] ?? -1
    }
    for (const match of text.matchAll(/^[ \t]*(import|export)\b/gm)) {
      const start = match.index + match[0].length
      const quote = nextQuote(start)
      if (quote < 0 || quote - start > 4000) continue
      const clause = text.slice(start, quote)
      const semicolon = clause.indexOf(';')
      if (semicolon >= 0) continue
      const head = clause.trimEnd()
      const sideEffect = match[1] === 'import' && head.trim() === ''
      if (!sideEffect && !(head.endsWith('from') && /[\s}*]$/.test(head.slice(0, -4)))) continue
      const close = nextQuote(quote + 1)
      if (close < 0 || text[close] !== text[quote] || close - quote > 500) continue
      const names = (clause.match(/\{([^}]*)\}/)?.[1] ?? '')
        .split(',')
        .map((one) => one.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0])
        .filter(Boolean)
      found.push({ module: text.slice(quote + 1, close), names, index: match.index })
    }
    for (const match of text.matchAll(/\b(?:import|require)\(\s*['"]([^'"\n]+)['"]\s*\)/g)) found.push({ module: match[1], names: [], index: match.index })
    return found
  }

  static packageOf(specifier) {
    if (specifier.startsWith('.') || specifier.startsWith('#') || specifier.startsWith('node:')) return null
    const parts = specifier.split('/')
    return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
  }

  static deps(pkg) {
    return { ...pkg.peerDependencies, ...pkg.optionalDependencies, ...pkg.devDependencies, ...pkg.dependencies }
  }

  static versionTuple(range) {
    const match = String(range).match(/(\d+)\.(\d+)\.(\d+)/) ?? String(range).match(/(\d+)(?:\.(\d+))?/)
    if (!match) return null
    return [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)]
  }

  static compare(a, b) {
    for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i]
    return 0
  }

  // JSON with comments and trailing commas (tsconfig.json), read without touching strings.
  static parseLooseJson(text) {
    let out = ''
    let inString = false
    for (let i = 0; i < text.length; i += 1) {
      const c = text[i]
      if (inString) {
        out += c
        if (c === '\\') {
          out += text[i + 1] ?? ''
          i += 1
        } else if (c === '"') inString = false
      } else if (c === '"') {
        inString = true
        out += c
      } else if (c === '/' && text[i + 1] === '/') {
        while (i < text.length && text[i] !== '\n') i += 1
        out += '\n'
      } else if (c === '/' && text[i + 1] === '*') {
        i = text.indexOf('*/', i + 2)
        if (i < 0) break
        i += 1
      } else out += c
    }
    return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'))
  }

  static pathValue(object, path) {
    let at = object
    for (const key of path.split('.')) {
      if (at === null || typeof at !== 'object' || !(key in at)) return { found: false, value: undefined }
      at = at[key]
    }
    return { found: true, value: at }
  }

  static text(value) {
    return typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  }

  // Findings of one rule on one file's content: [{ line, text }]. The glob is the caller's. In a test file
  // the inside of strings is blanked too (fixtures quote the code they test), unless `inStrings: true`.
  static evaluate(rule, content, path = '') {
    const when = rule.when ? new RegExp(rule.when) : null
    if (when && !when.test(content)) return []
    switch (rule.kind) {
      case 'pattern-banned':
      case 'config-pattern': {
        const masked = Doclib.mask(content, { strings: TEST_FILE.test(path) && rule.inStrings !== true })
        const hits = [...masked.matchAll(Doclib.regex(rule))]
        if (rule.kind === 'config-pattern' && rule.present === true) return hits.length ? [] : [{ line: 1, text: `falta /${rule.regex}/` }]
        const lineOf = Doclib.lines(masked)
        return hits.map((hit) => ({ line: lineOf(hit.index), text: hit[0].trim().slice(0, 80) }))
      }
      case 'pattern-required':
        return Doclib.regex(rule).test(content) ? [] : [{ line: 1, text: `falta /${rule.regex}/` }]
      case 'import-banned': {
        const masked = Doclib.maskComments(content)
        const modules = [rule.module].flat()
        const lineOf = Doclib.lines(masked)
        return Doclib.imports(masked)
          .filter((one) => modules.some((m) => one.module === m || (m.endsWith('/*') && one.module.startsWith(m.slice(0, -1)))))
          .filter((one) => !rule.names || one.names.some((name) => rule.names.includes(name)))
          .map((one) => ({ line: lineOf(one.index), text: `import de ${one.module}${rule.names ? ` (${one.names.filter((n) => rule.names.includes(n)).join(', ')})` : ''}` }))
      }
      case 'dep-banned': {
        const deps = Doclib.deps(Doclib.parseLooseJson(content))
        return [rule.deps].flat().filter((dep) => dep in deps).map((dep) => ({ line: 1, text: `${dep}@${deps[dep]}` }))
      }
      case 'dep-version': {
        const deps = Doclib.deps(Doclib.parseLooseJson(content))
        const out = []
        for (const dep of [rule.deps].flat()) {
          const have = deps[dep]
          if (have === undefined || /^(workspace|catalog|link|file|npm):/.test(have)) continue
          if (rule.exact && !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(have)) out.push({ line: 1, text: `${dep}@${have} (versão exata)` })
          const floor = rule.min && Doclib.versionTuple(have)
          if (floor && Doclib.compare(floor, Doclib.versionTuple(rule.min)) < 0) out.push({ line: 1, text: `${dep}@${have} (mínimo ${rule.min})` })
        }
        return out
      }
      case 'json': {
        const data = Doclib.parseLooseJson(content)
        const { found, value } = Doclib.pathValue(data, rule.path)
        // Not declared here but inherited (`extends`): the effective value is unknown, so nothing is claimed.
        // Absent passes unless the rule says the key is `required`; inherited (`extends`) is never judged.
        if (!found) return rule.required === true && !data.extends ? [{ line: 1, text: `${rule.path} ausente` }] : []
        if ('equals' in rule && JSON.stringify(value) !== JSON.stringify(rule.equals)) return [{ line: 1, text: `${rule.path} = ${JSON.stringify(value)} (esperado ${JSON.stringify(rule.equals)})` }]
        if ('notEquals' in rule && JSON.stringify(value) === JSON.stringify(rule.notEquals)) return [{ line: 1, text: `${rule.path} = ${JSON.stringify(value)}` }]
        if (rule.matches && !new RegExp(rule.matches).test(String(value))) return [{ line: 1, text: `${rule.path} = ${JSON.stringify(value)} (esperado /${rule.matches}/)` }]
        return []
      }
      default:
        return []
    }
  }

  // Which file (relative to the app) a rule reads: package.json for the dep kinds, `files`/`file` otherwise.
  static ruleFiles(rule) {
    if (rule.kind === 'dep-banned' || rule.kind === 'dep-version') return 'package.json'
    return rule.files ?? rule.file ?? DEFAULT_FILES
  }

  static apps(root) {
    const apps = existsSync(join(root, 'package.json')) ? ['.'] : []
    for (const name of readdirSync(root)) {
      if (name.startsWith('.') || name === 'node_modules') continue
      const dir = join(root, name)
      if (statSync(dir).isDirectory() && existsSync(join(dir, 'package.json'))) apps.push(name)
    }
    return apps
  }

  static appOf(apps, path) {
    return apps.filter((app) => app !== '.' && path.startsWith(`${app}/`)).sort((a, b) => b.length - a.length)[0] ?? '.'
  }

  static readJson(path) {
    try {
      return JSON.parse(readFileSync(path, 'utf8'))
    } catch {
      return {}
    }
  }

  // Active rules per app: a library is checked only where the app's package.json declares one of its packages.
  static activeRules(libs, root, apps) {
    const byApp = new Map()
    for (const app of apps) {
      const deps = Doclib.deps(Doclib.readJson(join(root, app, 'package.json')))
      const rules = []
      for (const lib of libs) {
        const packages = lib.block?.packages ?? []
        if (!packages.some((name) => Doclib.declares(deps, name))) continue
        for (const rule of lib.block?.rules ?? []) if (KINDS.includes(rule.kind)) rules.push({ lib, rule })
      }
      byApp.set(app, rules)
    }
    return byApp
  }

  static declares(deps, name) {
    return name.endsWith('/*') ? Object.keys(deps).some((dep) => dep.startsWith(name.slice(0, -1))) : name in deps
  }

  static citation(lib, rule) {
    const decision = lib.decisions.get(rule.id)
    const anchor = decision?.entry ? `#${decision.entry}` : '#decisões-que-a-doc-impõe'
    return { title: decision?.title ?? rule.id, doc: `_doc-lib/${lib.lib}.md${anchor}`, url: decision?.url ?? '' }
  }

  // The citation of each decision id (`zod#15`): what a check outside this runner prints next to its own
  // finding, so `_doc-lib/` is read in one place. An id with no bullet answers empty fields.
  static cite(root, ids, docLib) {
    const libs = new Map(Doclib.loadLibs(root, docLib).map((lib) => [lib.lib, lib]))
    return ids.map((id) => {
      const lib = libs.get(id.slice(0, id.lastIndexOf('#')))
      if (!lib?.decisions.has(id)) return { id, title: '', doc: '', url: '' }
      return { id, ...Doclib.citation(lib, { id }) }
    })
  }

  static check({ root, files, read, apps, docLib }) {
    const libs = Doclib.loadLibs(root, docLib)
    const broken = Doclib.broken(libs)
    const active = Doclib.activeRules(libs, root, apps)
    const findings = []
    for (const path of files) {
      if (SKIP.test(path)) continue
      const app = Doclib.appOf(apps, path)
      const inApp = app === '.' ? path : path.slice(app.length + 1)
      let content = null
      for (const { lib, rule } of active.get(app) ?? []) {
        if (!Doclib.matches(Doclib.ruleFiles(rule), inApp)) continue
        if (rule.ignore && Doclib.matches(rule.ignore, inApp)) continue
        content ??= read(path)
        if (content === null) break
        let hits
        try {
          hits = Doclib.evaluate(rule, content, inApp)
        } catch (error) {
          hits = [{ line: 1, text: `não deu para ler: ${error.message}` }]
        }
        for (const hit of hits) findings.push({ id: rule.id, lib: lib.lib, severity: rule.severity ?? 'warn', path, ...hit, fix: rule.fix, ...Doclib.citation(lib, rule) })
      }
    }
    return { findings, broken, libs }
  }

  static report({ findings, broken }) {
    const out = []
    for (const line of broken) out.push(`doclib: ${line}`)
    const byId = new Map()
    for (const one of findings) byId.set(one.id, [...(byId.get(one.id) ?? []), one])
    for (const [id, list] of byId) {
      const first = list[0]
      out.push(`${id} [${first.severity}] ${first.title}`)
      out.push(`  ${first.doc}  ${first.url}`)
      for (const one of list) out.push(`  ${one.path}:${one.line}  ${one.text}${one.fix ? `  -> ${one.fix}` : ''}`)
    }
    const errors = findings.filter((one) => one.severity === 'error').length
    const perLib = new Map()
    for (const one of findings) perLib.set(one.lib, (perLib.get(one.lib) ?? 0) + 1)
    const libs = [...perLib].map(([lib, n]) => `${lib} ${n}`).join(', ')
    out.push(`doclib: ${findings.length} achado(s): ${errors} error, ${findings.length - errors} warn${libs ? ` (${libs})` : ''}`)
    return out.join('\n')
  }

  // The session guard's view of one file about to be written: the libraries it imports (titles to show
  // once per session) and the `error` findings of the static kinds (the write is refused).
  static hook({ root, path, content }) {
    const libs = Doclib.loadLibs(root)
    const apps = Doclib.apps(root)
    const app = Doclib.appOf(apps, path)
    const inApp = app === '.' ? path : path.slice(app.length + 1)
    const imported = new Set(Doclib.imports(Doclib.maskComments(content)).map((one) => Doclib.packageOf(one.module)).filter(Boolean))
    const notice = libs
      .filter((lib) => (lib.block?.packages ?? []).some((name) => [...imported].some((pkg) => pkg === name || (name.endsWith('/*') && pkg.startsWith(name.slice(0, -1))))))
      .map((lib) => ({ lib: lib.lib, doc: `_doc-lib/${lib.lib}.md#decisões-que-a-doc-impõe`, titles: lib.bullets.filter((one) => one.id).map((one) => `${one.id} ${one.title}`) }))
    const deny = []
    for (const { lib, rule } of Doclib.activeRules(libs, root, apps).get(app) ?? []) {
      if (!STATIC_KINDS.has(rule.kind) || rule.severity !== 'error') continue
      if (!Doclib.matches(Doclib.ruleFiles(rule), inApp) || (rule.ignore && Doclib.matches(rule.ignore, inApp))) continue
      const cite = Doclib.citation(lib, rule)
      for (const hit of Doclib.evaluate(rule, content, inApp)) deny.push(`${rule.id} ${path}:${hit.line} ${hit.text}: ${cite.title} (${cite.doc} ${cite.url})`)
    }
    return { notice, deny, broken: Doclib.broken(libs) }
  }

  // Runs `work` under a time budget. `vm` is what interrupts a regex that never ends; a timer on the same
  // thread cannot. Over the budget it throws ERR_SCRIPT_EXECUTION_TIMEOUT.
  static withBudget(ms, work) {
    globalThis[BUDGET_SLOT] = work
    try {
      return BUDGET_SCRIPT.runInThisContext({ timeout: ms })
    } finally {
      delete globalThis[BUDGET_SLOT]
    }
  }

  // What `--hook` prints: the verdict and its state. `denied` wins over `failed`: a violation found is
  // real even when another library's block could not be read.
  static hookVerdict({ root, path, read, budget = HOOK_BUDGET_MS }) {
    const none = { notice: [], deny: [] }
    try {
      const content = read()
      const { notice, deny, broken } = Doclib.withBudget(budget, () => Doclib.hook({ root, path, content }))
      if (deny.length > 0) return { status: 'denied', notice, deny }
      if (broken.length > 0) return { status: 'failed', notice, deny, error: broken.join('; ') }
      return { status: 'ok', notice, deny }
    } catch (error) {
      if (error?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return { status: 'timeout', ...none, error: `doclib --hook passou de ${budget} ms em ${path}` }
      return { status: 'failed', ...none, error: String(error?.message ?? error).split('\n')[0] }
    }
  }

  static git(root, args) {
    const env = { ...process.env }
    for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[key]
    return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 })
  }

  static walk(root, dir = root) {
    const out = []
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      const rel = relative(root, full)
      if (SKIP.test(`${rel}/`)) continue
      if (statSync(full).isDirectory()) out.push(...Doclib.walk(root, full))
      else out.push(rel)
    }
    return out
  }

  static main(argv) {
    const root = argv.find((one) => one.startsWith('--root='))?.slice(7) ?? process.cwd()
    const hookAt = argv.indexOf('--hook')
    if (hookAt >= 0) {
      const budget = Number(argv.find((one) => one.startsWith('--budget='))?.slice(9)) || HOOK_BUDGET_MS
      const verdict = Doclib.hookVerdict({ root, path: argv[hookAt + 1] ?? '', read: () => readFileSync(0, 'utf8'), budget })
      process.stdout.write(`${JSON.stringify(verdict)}\n`)
      return HOOK_EXIT[verdict.status]
    }
    const docLib = argv.find((one) => one.startsWith('--doc-lib='))?.slice(10) ?? join(root, '_doc-lib')
    const citeAt = argv.indexOf('--cite')
    if (citeAt >= 0) {
      const ids = argv.slice(citeAt + 1).filter((one) => !one.startsWith('--'))
      process.stdout.write(`${JSON.stringify(Doclib.cite(root, ids, docLib))}\n`)
      return 0
    }
    if (!existsSync(docLib)) {
      console.log('doclib: sem _doc-lib/ neste repositório, nada a checar')
      return 0
    }
    const staged = argv.includes('--staged')
    const app = argv.find((one) => one.startsWith('--app='))?.slice(6)
    let files
    let read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : null)
    try {
      // `-z`: names as they are (accents included), not C-quoted.
      const list = staged ? Doclib.git(root, ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']) : Doclib.git(root, ['ls-files', '-z'])
      files = list.split('\0').filter(Boolean)
      if (staged) read = (path) => Doclib.git(root, ['show', `:${path}`])
    } catch {
      files = Doclib.walk(root)
    }
    if (app) files = files.filter((path) => path.startsWith(`${app}/`))
    const result = Doclib.check({ root, files, read, apps: Doclib.apps(root), docLib })
    console.log(Doclib.report(result))
    return result.broken.length || result.findings.some((one) => one.severity === 'error') ? 1 : 0
  }
}

export { HOOK_EXIT, KINDS, STATIC_KINDS, TEST_FILE }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = Doclib.main(process.argv.slice(2))
