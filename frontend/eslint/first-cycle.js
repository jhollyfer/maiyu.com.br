// @ts-check

import tseslint from 'typescript-eslint'

/**
 * A rule in its first sync cycle (`_standards/tooling.md` §11.5, DECISIONS.md #1251): a new lint rule
 * that fails project code arrives as a notice, and only fails from the next cycle on, when the
 * upstream takes it out of here. The project's `lint` runs `eslint . --max-warnings 0`, so a plain
 * `warn` would fail it all the same: the mode is the config file, not the severity.
 *
 * - `eslint.config.js` (the project's `lint`): the first-cycle rules are not in it.
 * - `eslint.notice.config.js` (`lint:notice`, run right after): only them, as `warn`, with no
 *   `--max-warnings`, so the findings are listed on every `lint` and the command still passes.
 * - `eslint.enforce.config.js` (the kit's own gate and the kit's lint tests): the whole config with
 *   them as `error`, because the kit holds itself to the rule from day one.
 *
 * The same file in every app of the kit (`scripts/kit-first-cycle.test.mjs` holds the copies equal).
 */
let enforcing = false

export class FirstCycle {
  /**
   * Loads a config with the first-cycle rules on. `eslint.enforce.config.js` wraps its import of
   * `eslint.config.js` in this.
   * @template T
   * @param {() => Promise<T>} load
   * @returns {Promise<T>}
   */
  static async enforced(load) {
    enforcing = true
    try {
      return await load()
    } finally {
      enforcing = false
    }
  }

  /**
   * The rules or blocks that exist only while enforcing: spread where the config lists them.
   * @template T
   * @param {...T} entries
   * @returns {Array<T>}
   */
  static when(...entries) {
    if (!enforcing) return []

    return entries
  }

  /**
   * The standalone config of `lint:notice`: the first-cycle rules as `warn` and nothing else, on the
   * plain TypeScript parser (none of them reads types, so the run costs seconds).
   * @param {object} options
   * @param {Array<import('eslint').Linter.Config>} options.config the app's full config: its plugins are registered (and no rule of theirs turned on), so an `eslint-disable` that names one still resolves
   * @param {Array<string>} options.ignores what the app's config never lints (generated output)
   * @param {Array<{ selector: string, message: string }>} [options.syntax] `no-restricted-syntax` selectors
   * @param {Array<string>} [options.syntaxExempt] the files the config exempts from them
   * @param {Array<{ regex: string, message: string }>} [options.patterns] `no-restricted-imports` patterns
   * @param {Array<import('eslint').Linter.Config>} [options.blocks] blocks of a local plugin, already `warn`
   * @returns {Array<import('eslint').Linter.Config>}
   */
  static notice({
    config: full,
    ignores,
    syntax = [],
    syntaxExempt = [],
    patterns = [],
    blocks = [],
  }) {
    /** @type {Array<import('eslint').Linter.Config>} */
    const config = [
      { ignores },
      {
        files: ['**/*.{js,mjs,cjs,ts,mts,cts,tsx}'],
        languageOptions: {
          parser: tseslint.parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: Object.assign({}, ...full.map((block) => block.plugins ?? {})),
        // The comments of the full config disable rules this one never turns on.
        linterOptions: { reportUnusedDisableDirectives: 'off' },
      },
    ]
    if (syntax.length > 0)
      config.push({
        files: ['**/*.{js,mjs,cjs,ts,mts,cts,tsx}'],
        ignores: syntaxExempt,
        rules: { 'no-restricted-syntax': ['warn', ...syntax] },
      })
    if (patterns.length > 0)
      config.push({
        files: ['**/*.{js,mjs,cjs,ts,mts,cts,tsx}'],
        rules: { 'no-restricted-imports': ['warn', { patterns }] },
      })

    return [...config, ...blocks]
  }
}
