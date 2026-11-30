import comments from '@eslint-community/eslint-plugin-eslint-comments/configs'
import { defineConfig } from 'eslint/config'
import importX from 'eslint-plugin-import-x'
import tseslint from 'typescript-eslint'

import { FirstCycle } from './eslint/first-cycle.js'

// Allowlist of `new` by symbol (`_standards/backend.md` §2.1). Only a class whose name matches
// the selector and that a library API forces you to instantiate goes in, each with its reason.
// Empty, the `:not` becomes `^()$`, which matches no name.
const NEW_ALLOWLIST = [
  // Web platform (`node:globals`), not a collaborator: the only way to cancel a listener or a
  // fetch. Matches the selector only because the name ends in `Controller`.
  'AbortController',
]

// `.then` only by `await` (`tooling.md` §4.1, `backend.md` §2 item 8): the chain hides the error path and
// reads out of order. `Promise.resolve().then(fn)` schedules a microtask and chains no result, so it
// stays (_doc-lib/eslint.md#docs/latest/rules/no-restricted-syntax).
const THEN_RULE = {
  selector:
    "CallExpression[callee.property.name='then']:not([callee.object.callee.object.name='Promise'][callee.object.callee.property.name='resolve'])",
  message: 'Use await, não .then (tooling.md §4.1).',
}

const NEW_SELECTOR =
  'NewExpression[callee.name=/(Service|UseCase|Policy|Controller|Repository|Seeder)$/]' +
  `:not([callee.name=/^(${NEW_ALLOWLIST.join('|')})$/])`

// One lib per role (`_standards/tooling.md` §0.1). `paths` matches the exact name; the subpath
// only falls into `patterns`.
const OUTSIDE_THE_HOUSE = [
  { name: 'date-fns', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  { name: 'dayjs', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  { name: 'moment', message: 'Data e hora: Luxon (tooling.md §0.1).' },
  {
    name: 'lucide-react',
    message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).',
  },
  {
    name: 'react-icons',
    message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).',
  },
  {
    name: '@tabler/icons-react',
    message: 'Ícone: @phosphor-icons/react (tooling.md §0.1).',
  },
  {
    name: 'yup',
    message: 'Schema: Zod, ou VineJS só no backend Adonis (tooling.md §0.1).',
  },
  { name: 'react-markdown', message: 'Markdown: Tiptap (tooling.md §0.1).' },
  { name: 'marked', message: 'Markdown: Tiptap (tooling.md §0.1).' },
  { name: 'markdown-it', message: 'Markdown: Tiptap (tooling.md §0.1).' },
]

// `../../` never leaves the resource (`typescript.md` §9): the rest goes by alias. What sits at the app
// root outside the source tree (`messages/`, `project.inlang/`, `resources/`) has no alias, so it stays,
// from any depth: the lookahead skips the further `../` before the folder. No `..` segment may follow
// the folder, or `../../resources/../app/core/x.js` would walk back in through the exception
// (_doc-lib/eslint.md#docs/latest/rules/no-restricted-imports, `regex`).
const PARENT_OF_PARENT = {
  regex:
    '^\\.\\./\\.\\./(?!(?:\\.\\./)*(?:messages|project\\.inlang|resources)/(?!(?:.*/)?\\.\\.(?:/|$)))',
  message:
    'Import relativo só dentro do recurso; o resto por alias (typescript.md §9).',
}

const OUTSIDE_PATTERNS = [
  {
    group: [
      'date-fns/*',
      'dayjs/*',
      'moment/*',
      'lucide-react/*',
      'react-icons/*',
      '@tabler/icons-react/*',
      'yup/*',
      'remark-*',
      'rehype-*',
    ],
    message: 'Biblioteca fora da casa (tooling.md §0.1).',
  },
  ...FirstCycle.when(PARENT_OF_PARENT),
]

const config = defineConfig([
  ...tseslint.configs.recommendedTypeChecked,
  comments.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      parserOptions: {
        // `ace.js` and the config files sit outside `tsconfig.json`; the parser docs allow
        // them through `allowDefaultProject` (_doc-lib/eslint.md#packages/parser).
        projectService: { allowDefaultProject: ['*.js'] },
      },
    },
    plugins: { 'import-x': importX },
    rules: {
      // no ternary: classic `if` or a lookup (`typescript.md` §13). `??`, `?.` and `&&` stay free.
      'no-ternary': 'error',
      // no `any`: `unknown` and narrowing at the boundary (`typescript.md` §2.1).
      '@typescript-eslint/no-explicit-any': 'error',
      // no `as`; `as const` is still allowed by `assertionStyle: 'never'`.
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'never' },
      ],
      // no `!`: narrowing at the top of the function.
      '@typescript-eslint/no-non-null-assertion': 'error',
      // always `type`, never `interface` (declaration merging: `*.d.ts` override below).
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      // `import type` autofix; lives with `verbatimModuleSyntax` (§3) and stays quiet on its own
      // in a file with a legacy decorator, with no per-line disable in Fastify.
      '@typescript-eslint/consistent-type-imports': 'error',
      // a floating promise is a rejection with no owner; a promise where void is expected is a silent error.
      // The Lucid query builder is thenable and mutates itself: `query.where(...)` inside an `if`
      // adds a condition, it does not fire a query. Only it is exempt
      // (`allowForKnownSafePromises`, https://typescript-eslint.io/rules/no-floating-promises).
      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          allowForKnownSafePromises: [
            {
              from: 'package',
              name: [
                'ModelQueryBuilderContract',
                'DatabaseQueryBuilderContract',
                'RelationQueryBuilderContract',
                'RelationSubQueryBuilderContract',
              ],
              package: '@adonisjs/lucid',
            },
          ],
        },
      ],
      '@typescript-eslint/no-misused-promises': 'error',
      // external -> internal alias (`#…`, `@maiyu/shared`) -> relative, blank line between groups.
      'import-x/order': [
        'error',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            ['parent', 'sibling', 'index'],
          ],
          // `@maiyu/shared` resolves through node_modules and would be `external` without the pathGroup.
          pathGroups: [
            { pattern: '#**', group: 'internal' },
            { pattern: '@maiyu/**', group: 'internal' },
          ],
          // The default excludes `external` from pathGroups, so `@maiyu/shared`, classified as
          // external, would never reach the `internal` group above.
          pathGroupsExcludedImportTypes: ['builtin'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc' },
        },
      ],
      // an `eslint-disable` with no reason beside it does not pass (§10.2).
      '@eslint-community/eslint-comments/require-description': 'error',
      // the framework logger, never `console` (`backend.md` §4.2); also catches a forgotten debug
      // log. A CLI script writes to `process.stdout`.
      'no-console': 'error',
      // a file past this asks for a split (house opinion). `warn` only fails because the lint
      // script runs with `--max-warnings 0`.
      'max-lines': [
        'warn',
        { max: 1000, skipBlankLines: true, skipComments: true },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: OUTSIDE_THE_HOUSE,
          patterns: OUTSIDE_PATTERNS,
        },
      ],
      // a collaborator comes from the container, never from `new` (`backend.md` §2.1).
      'no-restricted-syntax': [
        'error',
        {
          selector: NEW_SELECTOR,
          message:
            'Colaborador vem do container: injete por construtor (backend.md §2.1).',
        },
        ...FirstCycle.when(THEN_RULE),
      ],
      // `.pipe()` neither propagates the error nor destroys the streams when one fails (`backend.md` §5.6).
      'no-restricted-properties': [
        'error',
        {
          property: 'pipe',
          message: 'Use pipeline de node:stream/promises (backend.md §5.6).',
        },
      ],
      // code from outside only runs in the isolated-vm (`backend-fastify.md` §13).
      'no-eval': 'error',
      'no-new-func': 'error',
      '@typescript-eslint/no-implied-eval': 'error',
    },
  },

  {
    // declaration merging requires `interface`: a language limit, not style.
    files: ['**/*.d.ts'],
    rules: { '@typescript-eslint/consistent-type-definitions': 'off' },
  },
  {
    // the unit test builds the use-case with the in-memory implementation (`_standards/DECISIONS.md` #116).
    // Its fixture (`tests/<theme>-unit-fixtures.ts`) builds the same doubles for the spec.
    files: ['**/*.unit.spec.ts', 'tests/*-unit-fixtures.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // The in-memory double and the spec stub answer an async contract with no I/O to await.
    files: ['**/*.memory.repository.ts', '**/*.unit.spec.ts'],
    rules: { '@typescript-eslint/require-await': 'off' },
  },
  {
    // Generated files are not linted: the fix disappears on the next generation.
    // `database/schema.ts` comes out of `node ace migration:run`; `.adonisjs/` is the Tuyau
    // registry; `build/` is the output of `node ace build` (the same list as `.prettierignore`).
    ignores: ['database/schema.ts', '.adonisjs/**', 'build/**'],
  },
  {
    // The lint's own modules and its two other configs (`eslint/first-cycle.js`).
    ignores: [
      'eslint/**',
      'eslint.enforce.config.js',
      'eslint.notice.config.js',
    ],
  },
])

export default config

/**
 * `lint:notice` (`eslint.notice.config.js`): the rules in their first sync cycle, as `warn`, with the
 * same exemptions the config above gives them (`_standards/tooling.md` §11.5, DECISIONS.md #1251).
 */
export const notice = FirstCycle.notice({
  config,
  ignores: ['database/schema.ts', '.adonisjs/**', 'build/**'],
  syntax: [THEN_RULE],
  // `no-restricted-syntax` is off in the unit spec and its fixture (the block above).
  syntaxExempt: ['**/*.unit.spec.ts', 'tests/*-unit-fixtures.ts'],
  patterns: [PARENT_OF_PARENT],
})
