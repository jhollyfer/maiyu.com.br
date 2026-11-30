import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * What the preparation of an E2E run may touch (`_standards/tooling.md` §7, DECISIONS.md #1148).
 *
 * The run prepares itself through the `setup` project and the two backend commands
 * (`e2e:accounts`, `e2e:cleanup`), never through a `globalSetup` (playwright#3,
 * _doc-lib/playwright.md#docs/test-global-setup-teardown) and never by reaching into Redis, the
 * database or the limiter of the API: deleting the rate-limit keys before the run loosens the
 * production limiter for the suite (DECISIONS.md #712), and the test stops proving what a real
 * client gets. A 429 in the suite is answered by `support/sign-in-retry.ts`, not by erasing the key.
 */
class E2eSources {
  static readonly ROOT = 'e2e'

  /** What reaches the infrastructure behind the API's back, and how the finding is named. */
  static readonly FORBIDDEN: ReadonlyArray<readonly [RegExp, string]> = [
    [/\bdocker\s+(compose\s+)?exec\b/, 'docker exec'],
    [/\bredis-cli\b/, 'redis-cli'],
    [/\b(FLUSHALL|FLUSHDB)\b/i, 'Redis flush'],
    [/\b(psql|mongosh)\b/, 'database shell'],
    [
      /from\s+['"](ioredis|redis|pg|postgres|mongodb|knex|@adonisjs\/(lucid|redis|limiter)[^'"]*)['"]/,
      'database, Redis or limiter client',
    ],
  ]

  /** Every `.ts` under `e2e/`, as a path from the app root. */
  static files(directory = E2eSources.ROOT): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) return E2eSources.files(path)
      if (entry.name.endsWith('.ts')) return [path]
      return []
    })
  }

  /** The name of each forbidden reach found in a source text. */
  static violations(source: string): string[] {
    return E2eSources.FORBIDDEN.filter(([pattern]) => pattern.test(source)).map(
      ([, name]) => name,
    )
  }
}

describe('E2E preparation', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('the config has no globalSetup nor globalTeardown: preparation is the setup project', async () => {
    vi.resetModules()
    vi.stubEnv('E2E_BASE_URL', 'http://localhost:3000')
    vi.stubEnv('E2E_API_URL', 'http://localhost:3333')
    const { default: config } = await import('../e2e/playwright.config')

    expect(config.globalSetup).toBeUndefined()
    expect(config.globalTeardown).toBeUndefined()
  })

  it('no file under e2e/ reaches Redis, the database or the limiter behind the API', () => {
    const found = E2eSources.files().flatMap((file) =>
      E2eSources.violations(readFileSync(file, 'utf8')).map(
        (name) => `${file}: ${name}`,
      ),
    )

    expect(found).toEqual([])
  })

  it('the scan sees the case it exists for: rate-limit keys deleted through docker exec', () => {
    const source =
      'execSync(`docker exec app-redis sh -c "redis-cli --scan --pattern \'*ratelimit:*\' | xargs -r redis-cli del"`)'

    expect(E2eSources.violations(source)).toEqual(['docker exec', 'redis-cli'])
    expect(E2eSources.violations("import { Redis } from 'ioredis'")).toEqual([
      'database, Redis or limiter client',
    ])
    expect(
      E2eSources.violations("execFileSync('node', ['ace.js', 'e2e:accounts'])"),
    ).toEqual([])
  })
})
