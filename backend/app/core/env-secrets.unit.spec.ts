import { readFile } from 'node:fs/promises'

import { Secret } from '@adonisjs/core/helpers'
import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import EnvBlocks from '#core/env-blocks'
import EnvSecrets, { type EnvSecretKey } from '#core/env-secrets'

/**
 * The variables of the `RUN` that builds the image in `Dockerfile-production` (`KEY=value \`
 * lines after `RUN NODE_ENV=`): `node ace build` boots `start/env.ts` with exactly these.
 */
async function buildEnv(): Promise<ReadonlyMap<string, string>> {
  const dockerfile = await readFile(
    app.makePath('Dockerfile-production'),
    'utf8',
  )
  const start = dockerfile.indexOf('RUN NODE_ENV=')
  const lines = dockerfile.slice(start + 'RUN '.length).split('\n')
  const values = new Map<string, string>()

  for (const line of lines) {
    const match = /^\s*([A-Z_]+)=(\S+)\s*\\?$/.exec(line)
    if (!match?.[1] || match[2] === undefined) break
    values.set(match[1], match[2])
  }

  return values
}

type Values = Readonly<Record<EnvSecretKey, unknown>>

/** What `node ace generate:key` writes: 32 random characters, read by the schema as a `Secret`. */
const GENERATED = new Secret('aB3dE6gH9jK2mN5pQ8sT1vW4yZ7bC0eF')

const GOOD: Values = {
  NODE_ENV: 'production',
  APP_KEY: GENERATED,
  REDIS_URL: 'redis://:f00dcafe@redis:6379',
}

function problems(values: Partial<Values>): readonly string[] {
  const all = { ...GOOD, ...values }

  return EnvSecrets.problems((key) => all[key])
}

test.group('core > env secrets', () => {
  test('the exact env of the image build boots: the placeholder is not checked outside production', async ({
    assert,
  }) => {
    const env = await buildEnv()

    assert.equal(env.get('NODE_ENV'), 'development')
    assert.equal(env.get('APP_KEY'), EnvSecrets.BUILD_PLACEHOLDER)
    assert.doesNotThrow(() => EnvBlocks.assert((key) => env.get(key)))
  })

  test('outside production no APP_KEY is checked: dev and test keep their local values', ({
    assert,
  }) => {
    assert.deepEqual(problems({ NODE_ENV: 'development', APP_KEY: 'dev' }), [])
    assert.deepEqual(problems({ NODE_ENV: 'test', APP_KEY: '' }), [])
  })

  test('when every secret is in shape, nothing is reported', ({ assert }) => {
    assert.deepEqual(problems({}), [])
  })

  test('the APP_KEY of generate:key passes, as a Secret or as text', ({
    assert,
  }) => {
    assert.deepEqual(problems({ APP_KEY: GENERATED.release() }), [])
  })

  test('an APP_KEY one character short of the floor stops the boot, saying how to generate one', ({
    assert,
  }) => {
    const [problem] = problems({ APP_KEY: new Secret('a'.repeat(31)) })

    assert.match(
      problem ?? '',
      /APP_KEY needs at least 32 characters \(it has 31\)/,
    )
    assert.include(problem ?? '', 'node ace generate:key')
  })

  test('an APP_KEY written by hand, like the company name, stops the boot', ({
    assert,
  }) => {
    assert.lengthOf(problems({ APP_KEY: 'acme' }), 1)
  })

  test('in production, the build placeholder of Dockerfile-production is public and stops the boot', ({
    assert,
  }) => {
    const [problem] = problems({
      APP_KEY: new Secret(EnvSecrets.BUILD_PLACEHOLDER),
    })

    assert.include(problem ?? '', 'public build placeholder')
  })

  test('in production, a REDIS_URL without password stops the boot', ({
    assert,
  }) => {
    const [problem] = problems({ REDIS_URL: 'redis://redis:6379' })

    assert.include(problem ?? '', 'REDIS_URL needs the Redis password')
  })

  test('in production, a REDIS_URL that is not a URL stops the boot', ({
    assert,
  }) => {
    assert.lengthOf(problems({ REDIS_URL: 'redis:6379 without scheme' }), 1)
  })

  test('an empty REDIS_URL is the mail block off, and is not checked', ({
    assert,
  }) => {
    assert.deepEqual(problems({ REDIS_URL: '' }), [])
    assert.deepEqual(problems({ REDIS_URL: undefined }), [])
  })

  test('outside production, the local Redis without password is accepted', ({
    assert,
  }) => {
    assert.deepEqual(
      problems({
        NODE_ENV: 'development',
        REDIS_URL: 'redis://localhost:6379',
      }),
      [],
    )
  })

  test('every weak secret is listed at once', ({ assert }) => {
    assert.lengthOf(
      problems({ APP_KEY: 'short', REDIS_URL: 'redis://redis:6379' }),
      2,
    )
  })
})
