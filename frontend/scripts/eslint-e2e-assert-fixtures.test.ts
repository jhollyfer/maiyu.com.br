import { ESLint, Linter } from 'eslint'
import playwright from 'eslint-plugin-playwright'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

/**
 * The fixtures of `e2e/support/test.ts` named `expect<What>` assert inside (`expectScreen`,
 * `expectNoBlockingViolations`), so a test that only calls them is not a test without assertions
 * (DECISIONS.md #1122). The option lives in the `e2e/**` block of `eslint.config.js`
 * (`playwright/expect-expect`, `assertFunctionPatterns`); this suite holds it to what it frees and
 * to what it keeps charging.
 */
const Configured = z.object({
  rules: z.object({
    'playwright/expect-expect': z.tuple([
      z.union([z.string(), z.number()]),
      z.object({ assertFunctionPatterns: z.array(z.string()) }),
    ]),
  }),
})

const eslint = new ESLint({ overrideConfigFile: 'eslint.enforce.config.js' })

class E2eLint {
  /** The messages of `expect-expect` for a spec, with the option the kit configured. */
  static async hits(code: string): Promise<Array<string>> {
    const config: unknown = await eslint.calculateConfigForFile(
      'e2e/panel-pages.spec.ts',
    )
    const [, options] =
      Configured.parse(config).rules['playwright/expect-expect']

    return new Linter()
      .verify(
        code,
        [
          {
            files: ['**/*.ts'],
            languageOptions: { parser: tseslint.parser },
            plugins: { playwright },
            rules: { 'playwright/expect-expect': ['error', options] },
          },
        ],
        'e2e/x.spec.ts',
      )
      .map((message) => message.message)
  }
}

describe('playwright/expect-expect in e2e/**', () => {
  it('takes a fixture named expect<What> for the assertion of the test', async () => {
    expect(
      await E2eLint.hits(`
        test('opens', async ({ page, expectScreen }) => {
          await page.goto('/pt-br/profile')
          await expectScreen('/pt-br/profile')
        })
      `),
    ).toEqual([])
  })

  it('keeps charging the test that asserts nothing', async () => {
    expect(
      await E2eLint.hits(`
        test('opens', async ({ page }) => {
          await page.goto('/pt-br/profile')
        })
      `),
    ).toHaveLength(1)
  })

  it('does not take any helper for an assertion: only the name that starts with expect', async () => {
    expect(
      await E2eLint.hits(`
        test('opens', async ({ page, watch }) => {
          await page.goto('/pt-br/profile')
          watch(page)
          await expected(page)
        })
      `),
    ).toHaveLength(1)
  })
})
