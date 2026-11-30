import { ESLint } from 'eslint'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * `.then` only by `await`, and `../../` only for what has no alias (_standards/tooling.md §4.1,
 * typescript.md §9, DECISIONS.md #1063): both bans live in `eslint.config.js` (`THEN_RULE`,
 * `PARENT_OF_PARENT`). This suite runs the project's own config with only those two rules on and
 * without the typed parser (the code below is in no tsconfig), and holds each ban to what it
 * reports and what it lets through.
 */
const eslint = new ESLint({
  overrideConfigFile: 'eslint.enforce.config.js',
  overrideConfig: [
    { languageOptions: { parserOptions: { projectService: false } } },
  ],
  ruleFilter: ({ ruleId }) =>
    ruleId === 'no-restricted-syntax' || ruleId === 'no-restricted-imports',
})

const THEN_MESSAGE = 'Use await, não .then (tooling.md §4.1).'
const PARENT_MESSAGE = 'typescript.md §9'

/** What the two bans report on `code` written in `path`, one message per hit. */
async function hits(code: string, path: string) {
  const results = await eslint.lintText(code, { filePath: path })
  return results.flatMap((each) => each.messages).map((each) => each.message)
}

// Loading the config imports every plugin and the parser: a cold start that is not the first case's.
beforeAll(async () => {
  await eslint.lintText('', { filePath: 'src/lib/thing.ts' })
}, 60_000)

describe('THEN_RULE: `.then` only by `await`', () => {
  it.each([
    'src/lib/thing.ts',
    'src/lib/thing.test.ts',
    'src/components/common/thing/thing.tsx',
    'src/routes/_private/things/index.tsx',
    'e2e/support/thing.ts',
  ])('refuses a chained `.then` in %s', async (path) => {
    const found = await hits(
      'export const total = (count: Promise<number>) => count.then((each) => each + 1)',
      path,
    )
    expect(found).toEqual([THEN_MESSAGE])
  })

  it('lets `Promise.resolve().then(fn)` through: a microtask, no chained result', async () => {
    const found = await hits(
      'export const later = (run: () => void) => Promise.resolve().then(run)',
      'src/lib/thing.ts',
    )
    expect(found).toEqual([])
  })

  it('lets `await` through', async () => {
    const found = await hits(
      'export const total = async (count: Promise<number>) => (await count) + 1',
      'src/lib/thing.ts',
    )
    expect(found).toEqual([])
  })

  it.each([
    'src/components/ui/code-block.tsx',
    'src/hooks/use-highlighted-code.ts',
    'src/hooks/use-mobile.ts',
    'src/lib/highlighter.tsx',
  ])(
    'leaves %s out: the registry writes it and the project does not edit it',
    async (path) => {
      const found = await hits(
        'export const total = (count: Promise<number>) => count.then((each) => each + 1)',
        path,
      )
      expect(found).toEqual([])
    },
  )

  it('keeps the `new` ban on the registry output', async () => {
    const found = await hits(
      'export const service = new ThingService()',
      'src/components/ui/code-block.tsx',
    )
    expect(found).toHaveLength(1)
    expect(found[0]).toContain('Colaborador')
  })
})

describe('PARENT_OF_PARENT: `../../` never leaves the resource', () => {
  it.each([
    '../../lib/cn',
    '../../../components/common/field/field',
    '../../../../integrations/api/request',
    '../../messages-old/pt-BR.json',
    '../../src/messages/pt-BR.json',
    // The exception ends at the first `..` after the folder: this one lands back in `src/`.
    '../../messages/../src/lib/cn',
    '../../../resources/../src/lib/cn',
  ])('refuses %s', async (source) => {
    const found = await hits(
      `import thing from '${source}'\nexport default thing`,
      'src/routes/_private/things/-components/thing-form.tsx',
    )
    expect(found).toHaveLength(1)
    expect(found[0]).toContain(PARENT_MESSAGE)
  })

  it.each(['./thing', '../thing', '#/lib/cn'])(
    'lets %s through',
    async (source) => {
      const found = await hits(
        `import thing from '${source}'\nexport default thing`,
        'src/routes/_private/things/-components/thing-form.tsx',
      )
      expect(found).toEqual([])
    },
  )

  it.each([
    '../../messages/pt-BR.json',
    '../../project.inlang/paraglide.config',
    '../../resources/thing.json',
    '../../../messages/pt-BR.json',
    '../../../../messages/pt-BR.json',
    '../../../../../project.inlang/paraglide.config',
    '../../../resources/thing.json',
  ])(
    'lets %s through: outside the source tree, with no alias, from any depth',
    async (source) => {
      const found = await hits(
        `import thing from '${source}'\nexport default thing`,
        'src/routes/_private/things/-components/thing-form.tsx',
      )
      expect(found).toEqual([])
    },
  )

  it('goes by the folder name, not by where the path lands: a known limit', async () => {
    // A route folder named `messages/` two levels up reads like the root one (typescript.md §9).
    const found = await hits(
      "import thing from '../../messages/-components/thing-card'\nexport default thing",
      'src/routes/_private/things/-components/thing-form.tsx',
    )
    expect(found).toEqual([])
  })
})
