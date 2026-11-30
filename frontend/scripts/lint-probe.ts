import { ESLint, Linter } from 'eslint'
import tseslint from 'typescript-eslint'
import { z } from 'zod'

const Severity = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal('off'),
  z.literal('warn'),
  z.literal('error'),
])

const Entry = z.tuple([Severity]).rest(z.unknown())

/** The house bans written with ESLint's own `no-restricted-*` rules (`eslint.config.js`). */
const Restricted = z.object({
  rules: z.object({
    'no-restricted-syntax': Entry.optional(),
    'no-restricted-properties': Entry.optional(),
    'no-restricted-globals': Entry.optional(),
  }),
})

/**
 * The harness of the suites that hold a house ban of `eslint.config.js` to where it applies and what
 * it reports (`scripts/eslint-*.test.ts`). It asks the project's real config which `no-restricted-*`
 * options reach a path (`calculateConfigForFile`, so the `files`/`ignores` of every block count) and
 * runs only those rules over a snippet: the type-checked rules need the project service and a file on
 * disk, and are not the subject (https://eslint.org/docs/latest/integrate/nodejs-api, `ESLint` and
 * `Linter`; the selectors are _doc-lib/eslint.md#docs/latest/extend/selectors).
 */
export class LintProbe {
  private static readonly eslint = new ESLint({
    overrideConfigFile: 'eslint.enforce.config.js',
  })

  /** The `no-restricted-*` entries the project's config applies to `path`. */
  static async restricted(
    path: string,
  ): Promise<z.output<typeof Restricted>['rules']> {
    const config: unknown = await LintProbe.eslint.calculateConfigForFile(path)

    return Restricted.parse(config).rules
  }

  /** What those bans report on `code` written at `path`, one message per hit. */
  static async messages(code: string, path: string): Promise<Array<string>> {
    const rules = await LintProbe.restricted(path)

    return new Linter()
      .verify(
        code,
        [
          {
            files: ['**/*.{ts,tsx}'],
            languageOptions: { parser: tseslint.parser },
            rules,
          },
        ],
        { filename: path },
      )
      .map((each) => each.message)
  }
}
