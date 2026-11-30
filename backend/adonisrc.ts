import { indexPolicies } from '@adonisjs/bouncer'
import { indexEntities } from '@adonisjs/core'
import { defineConfig } from '@adonisjs/core/app'
import { generateRegistry } from '@tuyau/core/hooks'

export default defineConfig({
  /*
  |--------------------------------------------------------------------------
  | Experimental flags
  |--------------------------------------------------------------------------
  |
  | The following features will be enabled by default in the next major release
  | of AdonisJS. You can opt into them today to avoid any breaking changes
  | during upgrade.
  |
  */
  experimental: {},

  /*
  |--------------------------------------------------------------------------
  | Commands
  |--------------------------------------------------------------------------
  |
  | List of ace commands to register from packages. The application commands
  | will be scanned automatically from the "./commands" directory.
  |
  */
  commands: [
    () => import('@adonisjs/core/commands'),
    () => import('@adonisjs/lucid/commands'),
    // --- optional: mail ---
    () => import('@adonisjs/queue/commands'),
    // --- end optional ---
    () => import('@adonisjs/bouncer/commands'),
  ],

  /*
  |--------------------------------------------------------------------------
  | Service providers
  |--------------------------------------------------------------------------
  |
  | List of service providers to import and register when booting the
  | application
  |
  */
  providers: [
    () => import('@adonisjs/core/providers/app_provider'),
    () => import('@adonisjs/core/providers/hash_provider'),
    {
      file: () => import('@adonisjs/core/providers/repl_provider'),
      environment: ['repl', 'test'],
    },
    () => import('@adonisjs/core/providers/vinejs_provider'),
    () => import('@adonisjs/shield/shield_provider'),
    () => import('@adonisjs/lucid/database_provider'),
    () => import('@adonisjs/cors/cors_provider'),
    () => import('@adonisjs/auth/auth_provider'),
    () => import('@adonisjs/drive/drive_provider'),
    () => import('@adonisjs/limiter/limiter_provider'),
    () => import('#providers/storage.provider'),
    () => import('#providers/repository.provider'),
    () => import('@adonisjs/bouncer/bouncer_provider'),
    () => import('@adonisjs/i18n/i18n_provider'),
    () => import('#providers/i18n.provider'),
    () => import('#providers/clock.provider'),
    () => import('#providers/id-generator.provider'),
    () => import('#providers/secret-crypto.provider'),
    () => import('#providers/http-outbound.provider'),
    () => import('#providers/email-change.provider'),
    // --- optional: mail ---
    () => import('@adonisjs/redis/redis_provider'),
    () => import('@adonisjs/queue/queue_provider'),
    () => import('@adonisjs/mail/mail_provider'),
    () => import('#providers/mail.provider'),
    // --- end optional ---
    // --- optional: image-processing ---
    () => import('#providers/image-processing.provider'),
    // --- end optional ---
  ],

  /*
  |--------------------------------------------------------------------------
  | Preloads
  |--------------------------------------------------------------------------
  |
  | List of modules to import before starting the application.
  |
  */
  // `#start/limiter` is not a preload: Adonis imports this list in parallel, the limiter has a
  // top-level await (`limiter/services/main`), and `start/routes.ts` already imports it statically;
  // the duplicate import could make `routes` read a throttle before it existed (ReferenceError at boot).
  preloads: [
    () => import('#start/mail'),
    () => import('#start/mail'),
    () => import('#start/events'),
    () => import('#start/mail'),
    () => import('#start/routes'),
    () => import('#start/kernel'),
    () => import('#start/validator'),
    () => import('#start/events'),
    // --- optional: mail ---
    () => import('#start/mail'),
    // --- end optional ---
  ],

  /*
  |--------------------------------------------------------------------------
  | Tests
  |--------------------------------------------------------------------------
  |
  | List of test suites to organize tests by their type. Feel free to remove
  | and add additional suites.
  |
  */
  tests: {
    // Two suites (_standards/architecture.md §3.2 and §8): `unit` opens no database
    // or HTTP and runs the rule fast; `functional` boots the real application
    // and talks to Postgres and MinIO. The suffix separates the runner, and the spec lives
    // next to what it covers. The spec of a seeder or of a `database/` piece lives in
    // `tests/seeders/`, never in `database/` (Lucid loads every script file of `database/seeders/`
    // as a seeder, DECISIONS.md #380); `tests/suite-globs.unit.spec.ts` fails on a spec no glob
    // reaches (DECISIONS.md #812).
    suites: [
      {
        files: [
          'app/**/*.unit.spec.{ts,js}',
          'commands/**/*.unit.spec.{ts,js}',
          'scripts/**/*.unit.spec.{ts,js}',
          'tests/**/*.unit.spec.{ts,js}',
          'resources/**/*.unit.spec.{ts,js}',
          'start/**/*.unit.spec.{ts,js}',
        ],
        name: 'unit',
        timeout: 5000,
      },
      {
        files: [
          'app/**/*.e2e.spec.{ts,js}',
          'commands/**/*.e2e.spec.{ts,js}',
          'scripts/**/*.e2e.spec.{ts,js}',
          // The seeder spec lives in tests/seeders/, never in database/seeders/: Lucid loads every
          // script file there as a seeder (DECISIONS.md #380).
          'tests/**/*.e2e.spec.{ts,js}',
        ],
        name: 'functional',
        timeout: 30000,
      },
    ],
    forceExit: false,
  },

  /*
  |--------------------------------------------------------------------------
  | Metafiles
  |--------------------------------------------------------------------------
  |
  | A collection of files you want to copy to the build folder when creating
  | the production build.
  |
  */
  metaFiles: [
    // `openapi.json` is generated by `node ace openapi:generate` and served at
    // `/openapi.json`. Without this entry the production build does not copy it, and the route
    // answers 500 on the built server - but works in development.
    { pattern: 'openapi.json', reloadServer: false },
    // The translations (`@adonisjs/i18n` reads them from disk at boot): without this entry the
    // built server answers every message with its key.
    {
      pattern: 'resources/lang/**/*.{json,yaml,yml}',
      reloadServer: false,
    },
    // The seed data read from disk (the demo image `database/data/demo/sample.png`): without this
    // entry the built server has no file and the demo records come out without their image.
    { pattern: 'database/data/**/*', reloadServer: false },
  ],

  hooks: {
    init: [
      indexEntities({
        transformers: { enabled: true },
        controllers: {
          source: 'app/features',
          glob: ['**/*.controller.ts'],
          importAlias: '#features',
        },
      }),
      generateRegistry(),
      // Policies in kebab-case with a role suffix (_standards/architecture.md §3).
      indexPolicies({ glob: ['**/*.policy.ts'] }),
    ],
  },

  directories: {
    httpControllers: 'app/features',
  },
})
