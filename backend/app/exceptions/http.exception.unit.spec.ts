import { readdir, readFile } from 'node:fs/promises'
import { relative } from 'node:path'

import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'
import ts from 'typescript'

import { LOCALE, LOCALES } from '@maiyu/shared'

import { icuVariables, langFiles, readLang } from '#tests/lang-fixtures'

/**
 * The messages of `resources/lang/` against the code that reads them (`_standards/i18n.md` §4).
 * The code is the source of truth for the list: every literal key it hands the translator
 * (`i18n.t('errors.internal')`, a `{ key: 'errors.not_found' }` table, `this.hidden(code, key)`)
 * must have text in the three languages, every key of the files must be read by some code, and a
 * call that passes data must pass the ICU variables of its text. Without it a new error answers the
 * raw key, and a removed one leaves text nobody reads. `lang.unit.spec.ts` compares the languages
 * with each other; this one compares them with the code. From adacaibs
 * `http.exception.unit.spec.ts`, over the kit's keys (the message key is not the `code`, #352).
 *
 * `validator.json` and `validator/shared/*` stay out: VineJS reads them by rule name, and
 * `lang.unit.spec.ts` holds them against `shared/`.
 */

const ROOTS = ['app', 'commands', 'database', 'providers', 'start']
const SOURCE = /(?<!\.spec)\.ts$/

type Call = {
  readonly key: string
  readonly variables: ReadonlyArray<string> | null
  readonly where: string
}

async function sources(): Promise<Array<string>> {
  const found: Array<string> = []

  for (const root of ROOTS) {
    const listing = await readdir(app.makePath(root), { recursive: true })
    for (const file of listing)
      if (SOURCE.test(file)) found.push(app.makePath(root, file))
  }

  return found
}

/** The property names of an object literal, sorted; `null` when the data is not a literal. */
function variablesOf(
  data: ts.Expression | undefined,
): ReadonlyArray<string> | null {
  if (data === undefined) return []
  if (!ts.isObjectLiteralExpression(data)) return null

  return data.properties
    .map((property) => property.name?.getText() ?? '')
    .sort()
}

function visit(node: ts.Node, each: (node: ts.Node) => void): void {
  each(node)
  ts.forEachChild(node, (child) => visit(child, each))
}

const translated = (await langFiles(LOCALE.PT_BR)).filter(
  (file) => !file.startsWith('validator'),
)
const KEY = new RegExp(
  `^(${translated.join('|')})\\.[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)*$`,
)

/**
 * The methods that hand their key argument to the translator besides `.t`: the policy denials
 * (`this.hidden(code, key)`, `session-scoped-policy.base.ts`) and the handler's own `translate`.
 */
const KEY_TAKERS = new Set(['hidden', 'forbidden', 'translate'])

/** A key handed to the translator by a table: `{ key: 'errors.not_found' }`. */
function isKeyEntry(node: ts.Node): boolean {
  const parent = node.parent
  return (
    ts.isPropertyAssignment(parent) &&
    parent.initializer === node &&
    parent.name.getText() === 'key'
  )
}

/** Whether a call hands `node` to the translator, as the key argument. */
function isTakerArgument(node: ts.Node): boolean {
  const parent = node.parent
  if (
    !ts.isCallExpression(parent) ||
    !parent.arguments.some((arg) => arg === node)
  )
    return false
  const callee = parent.expression

  return (
    ts.isPropertyAccessExpression(callee) &&
    (callee.name.text === 't' || KEY_TAKERS.has(callee.name.text))
  )
}

/**
 * The keys of the code. `literals` is every string shaped like a key, wide on purpose: a key no
 * literal names is an orphan. `read` is the narrow set the translator really receives (a `.t`
 * argument, a policy denial, a `key:` entry of a table), so a route name or a column that happens
 * to look like a key (`tenants.id`) is not taken for a missing message.
 */
async function scan() {
  const literals = new Set<string>()
  const read = new Set<string>()
  const calls: Array<Call> = []
  const dynamic: Array<string> = []

  for (const file of await sources()) {
    const text = await readFile(file, 'utf8')
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    const where = relative(app.makePath(), file)

    visit(source, (node) => {
      if (ts.isStringLiteralLike(node) && KEY.test(node.text)) {
        literals.add(node.text)
        if (isKeyEntry(node) || isTakerArgument(node)) read.add(node.text)
      }

      if (
        !ts.isCallExpression(node) ||
        !ts.isPropertyAccessExpression(node.expression) ||
        node.expression.name.text !== 't'
      )
        return

      const [key, data] = node.arguments
      if (key === undefined) return
      if (ts.isTemplateExpression(key)) {
        dynamic.push(`${where}: ${node.getText()}`)
        return
      }
      if (!ts.isStringLiteralLike(key) || !KEY.test(key.text)) return

      calls.push({
        key: key.text,
        variables: variablesOf(data),
        where,
      })
    })
  }

  return { literals, read, calls, dynamic }
}

const { literals, read, calls, dynamic } = await scan()

/** Every message of the translated files, by its full key (`errors.internal`). */
async function messagesOf(
  locale: (typeof LOCALES)[number],
): Promise<Map<string, string>> {
  const all = new Map<string, string>()

  for (const file of translated)
    for (const [key, message] of await readLang(locale, file))
      all.set(`${file}.${key}`, message)

  return all
}

test.group('lang > keys in the code', () => {
  test('the scan finds the translator calls, and none builds its key at runtime', ({
    assert,
  }) => {
    // A key assembled at runtime cannot be checked against the files.
    assert.deepEqual(dynamic, [])
    assert.isAbove(calls.length, 20)
    assert.isAbove(read.size, 20)
  })

  test('every key the code reads has text in the three languages', async ({
    assert,
  }) => {
    for (const locale of LOCALES) {
      const messages = await messagesOf(locale)
      const missing = [...read].filter((key) => !messages.has(key))

      assert.deepEqual(missing.sort(), [], locale)
    }
  })

  test('every key of the files is read by some code, so none is left over', async ({
    assert,
  }) => {
    const unused = [...(await messagesOf(LOCALE.PT_BR)).keys()].filter(
      (key) => !literals.has(key),
    )

    assert.deepEqual(unused.sort(), [])
  })

  test('a call hands over exactly the ICU variables of its text', async ({
    assert,
  }) => {
    const messages = await messagesOf(LOCALE.PT_BR)
    const diverging = calls
      .filter((call) => call.variables !== null)
      .filter(
        (call) =>
          icuVariables(messages.get(call.key) ?? '').join() !==
          (call.variables ?? []).join(),
      )
      .map((call) => `${call.where}: ${call.key}`)

    assert.deepEqual(diverging, [])
  })
})
