import { ESLint } from 'eslint'
import { beforeAll, describe, expect, it } from 'vitest'

/**
 * A rule in its first sync cycle is a notice in the project and an error in the kit
 * (`_standards/tooling.md` §11.5, DECISIONS.md #1251). The mode is the config file: the project's
 * `lint` reads `eslint.config.js`, where those rules are absent; `lint:notice` reads
 * `eslint.notice.config.js`, where they are the only ones and `warn`; the kit's gate reads
 * `eslint.enforce.config.js`, where they are `error` beside everything else.
 */
const untyped = [
  { languageOptions: { parserOptions: { projectService: false } } },
]
const HOUSE = (ruleId: string | null): boolean =>
  ruleId !== null &&
  (ruleId.startsWith('slop/') || ruleId.startsWith('no-restricted-'))

const project = new ESLint({
  overrideConfigFile: 'eslint.config.js',
  overrideConfig: untyped,
  ruleFilter: ({ ruleId }) => HOUSE(ruleId),
})
const notice = new ESLint({ overrideConfigFile: 'eslint.notice.config.js' })
const enforce = new ESLint({
  overrideConfigFile: 'eslint.enforce.config.js',
  overrideConfig: untyped,
  ruleFilter: ({ ruleId }) => HOUSE(ruleId),
})

const SCREEN = 'src/routes/_private/things/-components/thing.tsx'
// One finding of each first-cycle family, and one of a rule that is past its cycle (`new` of a
// collaborator), which fails in the project from the first day.
const FIRST_CYCLE = [
  "import thing from '../../thing'",
  'export const total = (count: Promise<number>) => count.then((each) => each + thing)',
  'export const Thing = () => <div className="text-sm" />',
].join('\n')
const PAST_CYCLE = 'export const service = new ThingService()'

type Hit = Readonly<{ rule: string | null; severity: number }>

async function hits(
  eslint: ESLint,
  code: string,
  path: string = SCREEN,
): Promise<Array<Hit>> {
  const results = await eslint.lintText(code, { filePath: path })

  return results
    .flatMap((each) => each.messages)
    .map((each) => ({ rule: each.ruleId, severity: each.severity }))
}

const WARN = 1
const ERROR = 2
const THREE = [
  'no-restricted-imports',
  'no-restricted-syntax',
  'slop/text-scale',
]

beforeAll(async () => {
  await Promise.all(
    [project, notice, enforce].map((each) =>
      each.lintText('', { filePath: SCREEN }),
    ),
  )
}, 60_000)

describe('the project lint (eslint.config.js)', () => {
  it('does not charge a rule in its first cycle', async () => {
    expect(await hits(project, FIRST_CYCLE)).toEqual([])
  })

  it('still charges the rules past their cycle', async () => {
    expect(await hits(project, PAST_CYCLE)).toEqual([
      { rule: 'no-restricted-syntax', severity: ERROR },
    ])
  })
})

describe('the notice (eslint.notice.config.js)', () => {
  it('lists the first-cycle findings as warnings, so the command passes', async () => {
    const found = await hits(notice, FIRST_CYCLE)

    expect(found.map((each) => each.rule).sort()).toEqual(THREE)
    expect(found.every((each) => each.severity === WARN)).toBe(true)
  })

  it('carries nothing else: the rest is the lint own run', async () => {
    expect(await hits(notice, PAST_CYCLE)).toEqual([])
  })

  it('keeps the exemptions of the full config', async () => {
    // The registry chains a `.then` the project cannot edit; a test fixture is not a screen.
    expect(
      await hits(
        notice,
        'export const total = (count: Promise<number>) => count.then((each) => each + 1)',
        'src/components/ui/code-block.tsx',
      ),
    ).toEqual([])
    expect(
      await hits(
        notice,
        'export const Thing = () => <div className="text-sm" />',
        'src/components/common/thing/thing.test.tsx',
      ),
    ).toEqual([])
  })

  it('does not trip on a disable comment of a rule it does not load', async () => {
    const found = await hits(
      notice,
      [
        '// eslint-disable-next-line @typescript-eslint/no-unsafe-call -- the fixture has no types',
        'export const value = other()',
      ].join('\n'),
    )

    expect(found).toEqual([])
  })
})

describe('the kit gate (eslint.enforce.config.js)', () => {
  it('charges the first-cycle rules as errors', async () => {
    const found = await hits(enforce, FIRST_CYCLE)

    expect(found.map((each) => each.rule).sort()).toEqual(THREE)
    expect(found.every((each) => each.severity === ERROR)).toBe(true)
  })

  it('and the rules past their cycle beside them', async () => {
    expect(await hits(enforce, PAST_CYCLE)).toEqual([
      { rule: 'no-restricted-syntax', severity: ERROR },
    ])
  })
})
