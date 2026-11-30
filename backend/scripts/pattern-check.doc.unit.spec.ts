import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { test } from '@japa/runner'

import { CheckReport } from './check-report.ts'
import { PatternRules } from './pattern-check.rules.ts'
import type { SourceFile } from './pattern-check.rules.ts'
import { PatternCheck } from './pattern-check.ts'

const run = (files: ReadonlyArray<SourceFile>) =>
  PatternCheck.run({ files, exceptions: [], baseline: [] })

test.group('pattern:check > doc decisions (DECISIONS.md #1132)', (group) => {
  let root = ''
  group.each.setup(() => {
    root = mkdtempSync(join(tmpdir(), 'pattern-check-doc-'))
    mkdirSync(join(root, 'scripts'))
    return () => rmSync(root, { recursive: true, force: true })
  })

  /** A stand-in for the root runner: `--cite` answers what `body` evaluates to. */
  const runner = (body: string) =>
    writeFileSync(
      join(root, 'scripts/doclib-check.mjs'),
      `const ids = process.argv.slice(process.argv.indexOf('--cite') + 1)\n${body}\n`,
    )
  const database = [
    { path: 'backend/config/database.ts', text: 'export default {}\n' },
  ]

  test('a rule that enforces a doc decision names its id', ({ assert }) => {
    const docOf = (id: string) =>
      PatternRules.CATALOG.find((rule) => rule.id === id)?.doc
    assert.deepEqual(docOf('env-outside-config'), ['adonisjs#1'])
    assert.deepEqual(docOf('request-logger'), ['adonisjs#76'])
    assert.deepEqual(docOf('rollbacks-in-production'), ['lucid#4'])
    assert.deepEqual(docOf('query-exact-version'), ['tanstack-query#2'])
    assert.deepEqual(docOf('link-as-button'), ['base-ui#31', 'shadcn#27'])
    assert.isUndefined(docOf('or-fail'))
    for (const rule of PatternRules.CATALOG)
      for (const id of rule.doc ?? []) assert.match(id, /^[a-z0-9-]+#\d+$/)
  })

  test('the finding carries the decisions of its rule, with the lib file until the entry is read', ({
    assert,
  }) => {
    const [finding] = run(database)
    assert.equal(finding?.rule, 'rollbacks-in-production')
    assert.deepEqual(finding?.doc, [
      { id: 'lucid#4', doc: '_doc-lib/lucid.md', url: '' },
    ])
    const [plain] = run([
      { path: 'frontend/src/components/common/table/index.ts', text: '' },
    ])
    assert.equal(plain?.rule, 'index-barrel')
    assert.isUndefined(plain?.doc)
  })

  test('the report prints the id, the entry and the official URL under the finding', ({
    assert,
  }) => {
    const lines: string[] = []
    const cited = PatternCheck.cited(run(database), (ids) =>
      ids.map((id) => ({
        id,
        doc: '_doc-lib/lucid.md#configuration',
        url: 'https://lucid.adonisjs.com/docs/configuration',
      })),
    )
    CheckReport.print('pattern:check', cited, (line) => lines.push(line))
    assert.deepEqual(lines.slice(1), [
      '  backend.md §3',
      '    backend/config/database.ts:1',
      '        [rollbacks-in-production] `config/database.ts` sets `migrations.disableRollbacksInProduction: true`',
      '        doc lucid#4  _doc-lib/lucid.md#configuration  https://lucid.adonisjs.com/docs/configuration',
    ])
  })

  test('an id the runner does not know keeps the lib file, and one lookup serves every finding', ({
    assert,
  }) => {
    const asked: string[][] = []
    const findings = [...run(database), ...run(database), ...run([])]
    const cited = PatternCheck.cited(findings, (ids) => {
      asked.push([...ids])
      return [{ id: 'lucid#4', doc: '', url: '' }]
    })
    assert.deepEqual(asked, [['lucid#4']])
    assert.deepEqual(cited[0]?.doc, [
      { id: 'lucid#4', doc: '_doc-lib/lucid.md', url: '' },
    ])
    const lines: string[] = []
    CheckReport.print('x', cited, (line) => lines.push(line))
    assert.include(lines, '        doc lucid#4  _doc-lib/lucid.md')
    const none: string[][] = []
    PatternCheck.cited(
      run([
        { path: 'frontend/src/components/common/table/index.ts', text: '' },
      ]),
      (ids) => {
        none.push([...ids])
        return []
      },
    )
    assert.deepEqual(none, [])
  })

  test('citations come from `scripts/doclib-check.mjs --cite` of the repository root', ({
    assert,
  }) => {
    runner(
      "console.log(JSON.stringify(ids.map((id) => ({ id, title: 't', doc: '_doc-lib/lucid.md#configuration', url: 'https://x.test/' + id }))))",
    )
    assert.deepEqual(PatternCheck.citations(root)(['lucid#4', 'zod#1']), [
      {
        id: 'lucid#4',
        doc: '_doc-lib/lucid.md#configuration',
        url: 'https://x.test/lucid#4',
      },
      {
        id: 'zod#1',
        doc: '_doc-lib/lucid.md#configuration',
        url: 'https://x.test/zod#1',
      },
    ])
  })

  test('a runner that is missing, fails or answers something else never fails the check', ({
    assert,
  }) => {
    assert.deepEqual(PatternCheck.citations(root)(['lucid#4']), [])
    runner('process.exit(1)')
    assert.deepEqual(PatternCheck.citations(root)(['lucid#4']), [])
    runner("console.log('not json')")
    assert.deepEqual(PatternCheck.citations(root)(['lucid#4']), [])
    runner("console.log(JSON.stringify([{ id: 1 }, 'x', { id: 'lucid#4' }]))")
    assert.deepEqual(PatternCheck.citations(root)(['lucid#4']), [])
  })
})
