import { fileURLToPath } from 'node:url'

import { test } from '@japa/runner'
import { ESLint } from 'eslint'

/**
 * `.then` only by `await`, and `../../` only for what has no alias (`_standards/tooling.md` §4.1,
 * `typescript.md` §9, `DECISIONS.md` #1063): both bans live in `eslint.config.js` (`THEN_RULE`,
 * `PARENT_OF_PARENT`). The suite runs the backend's own config with only those two rules on and
 * without the typed parser (the code below is in no tsconfig).
 */
const eslint = new ESLint({
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  overrideConfigFile: fileURLToPath(
    new URL('../eslint.enforce.config.js', import.meta.url),
  ),
  overrideConfig: [
    { languageOptions: { parserOptions: { projectService: false } } },
  ],
  ruleFilter: ({ ruleId }) =>
    ruleId === 'no-restricted-syntax' || ruleId === 'no-restricted-imports',
})

const USE_CASE = 'app/features/things/create/create.use-case.ts'
const THEN_MESSAGE = 'Use await, não .then (tooling.md §4.1).'
const CHAINED =
  'export const total = (count: Promise<number>) => count.then((each) => each + 1)'

/** What the two bans report on `code` written in `path`, one message per hit. */
async function hits(code: string, path: string): Promise<string[]> {
  const results = await eslint.lintText(code, { filePath: path })
  return results.flatMap((each) => each.messages).map((each) => each.message)
}

/** The hits of one import of `source` written in the use case. */
function importHits(source: string): Promise<string[]> {
  return hits(`import thing from '${source}'\nexport default thing`, USE_CASE)
}

test.group('eslint > THEN_RULE: `.then` only by `await`', (group) => {
  // Loading the config imports every plugin and the parser: a cold start that is not the first
  // test's, and the suite's 5 s would count it.
  group.setup(async () => {
    await hits('', USE_CASE)
  })

  test('a chained `.then` is refused', async ({ assert }) => {
    assert.deepEqual(await hits(CHAINED, USE_CASE), [THEN_MESSAGE])
  })

  test('`Promise.resolve().then(fn)` passes: a microtask, no chained result', async ({
    assert,
  }) => {
    assert.deepEqual(
      await hits(
        'export const later = (run: () => void) => Promise.resolve().then(run)',
        USE_CASE,
      ),
      [],
    )
  })

  test('`await` passes', async ({ assert }) => {
    assert.deepEqual(
      await hits(
        'export const total = async (count: Promise<number>) => (await count) + 1',
        USE_CASE,
      ),
      [],
    )
  })

  test('the unit spec is out: it turns the whole rule off (DECISIONS.md #116)', async ({
    assert,
  }) => {
    assert.deepEqual(
      await hits(CHAINED, 'app/features/things/create/create.unit.spec.ts'),
      [],
    )
  })
})

test.group('eslint > PARENT_OF_PARENT: `../../` stays in the resource', () => {
  test('{source} is refused')
    .with([
      { source: '../../core/either.js' },
      { source: '../../../core/either.js' },
      { source: '../../../../start/env.js' },
      { source: '../../resources-old/lang/pt-BR/common.json' },
      { source: '../../app/resources/lang/pt-BR/common.json' },
      // The exception ends at the first `..` after the folder: these land back in `app/`.
      { source: '../../resources/../app/core/either.js' },
      { source: '../../../messages/../app/core/either.js' },
    ])
    .run(async ({ assert }, { source }) => {
      const found = await importHits(source)
      assert.lengthOf(found, 1)
      assert.match(found.join('\n'), /typescript\.md §9/)
    })

  test('{source} passes')
    .with([
      { source: './create.validator.js' },
      { source: '../things.repository.js' },
      { source: '#core/either' },
    ])
    .run(async ({ assert }, { source }) => {
      assert.deepEqual(await importHits(source), [])
    })

  test('{source} passes: no alias, outside the source tree, any depth')
    .with([
      { source: '../../resources/lang/pt-BR/common.json' },
      { source: '../../messages/pt-BR.json' },
      { source: '../../project.inlang/settings.json' },
      { source: '../../../resources/lang/pt-BR/common.json' },
      { source: '../../../../resources/lang/pt-BR/validator.json' },
      { source: '../../../../../messages/pt-BR.json' },
    ])
    .run(async ({ assert }, { source }) => {
      assert.deepEqual(await importHits(source), [])
    })

  test('a feature folder named `messages/` passes: the rule goes by name, a known limit', async ({
    assert,
  }) => {
    // `typescript.md` §9: the regex reads the folder name, not where the path lands.
    assert.deepEqual(
      await importHits('../../messages/send/send.use-case.js'),
      [],
    )
  })
})
