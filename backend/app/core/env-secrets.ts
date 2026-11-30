import { Secret } from '@adonisjs/core/helpers'

export type EnvSecretKey = 'NODE_ENV' | 'APP_KEY' | 'REDIS_URL'

export type EnvSecretReader = (key: EnvSecretKey) => unknown

/**
 * The keys of the catalog that guard a secret, read once more at boot after the schema
 * (`_standards/backend.md` §6.2). The schema only knows "present"; what it cannot say is whether
 * the value protects anything. `EnvBlocks.assert`, the gate every `start/env.ts` already calls,
 * runs these checks too, so no project has to wire them.
 *
 * - `APP_KEY` signs and encrypts the cookies and every `encryption.encrypt`. Whoever guesses it
 *   forges a session (_doc-lib/adonisjs.md#configuration, https://docs.adonisjs.com/configuration,
 *   "The APP_KEY"). The framework itself only refuses fewer than 16 characters, and only when the
 *   encrypter is first built; `node ace generate:key` gives 32, so a shorter key was written by
 *   hand. The build placeholder of `Dockerfile-production` is public and never runs in production.
 * - `REDIS_URL` holds the mail queue and, in a project that moves it there, the limiter counters.
 *   In production a Redis without `requirepass` is read and emptied by any process on the network
 *   (`_standards/tooling.md` §8.3, "Redis com senha no `REDIS_URL`"). Empty is the block off
 *   (DECISIONS.md #417) and is not checked.
 * - Both are checked only with `NODE_ENV=production`: the image build boots with the placeholder
 *   in development, and dev and test keep their local values.
 *
 * Brings the boot down instead of warning: a warning in a container log is what nobody reads
 * (the same choice as lowcodejs `start/env.ts`, DECISIONS.md #880).
 */
export default class EnvSecrets {
  static readonly APP_KEY_MIN_LENGTH = 32
  static readonly BUILD_PLACEHOLDER =
    'build-time-placeholder-not-used-at-runtime'

  private static readonly GENERATE_HINT =
    'generate one with `node ace generate:key`'

  /** One line per weak secret; empty list when every guarded key protects something. */
  static problems(read: EnvSecretReader): readonly string[] {
    // Production only, for both keys: `node ace build` boots `start/env.ts` with the build
    // placeholder and `NODE_ENV=development` (the `RUN` of `Dockerfile-production`), and dev and
    // test keep their local values.
    if (read('NODE_ENV') !== 'production') return []

    return [
      ...EnvSecrets.appKey(EnvSecrets.text(read('APP_KEY'))),
      ...EnvSecrets.redisUrl(EnvSecrets.text(read('REDIS_URL'))),
    ]
  }

  private static appKey(value: string): readonly string[] {
    if (value === EnvSecrets.BUILD_PLACEHOLDER) {
      return [
        `APP_KEY still has the public build placeholder: ${EnvSecrets.GENERATE_HINT}`,
      ]
    }

    if (value.length < EnvSecrets.APP_KEY_MIN_LENGTH) {
      return [
        `APP_KEY needs at least ${EnvSecrets.APP_KEY_MIN_LENGTH} characters (it has ${value.length}): ${EnvSecrets.GENERATE_HINT}`,
      ]
    }

    return []
  }

  private static redisUrl(value: string): readonly string[] {
    if (value === '') return []

    const url = URL.parse(value)

    if (url === null || url.password === '') {
      return [
        'REDIS_URL needs the Redis password in production (redis://:<password>@host:6379): start Redis with `--requirepass`',
      ]
    }

    return []
  }

  /** The raw text of a value: the released `Secret`, the trimmed string, or `''`. */
  private static text(value: unknown): string {
    if (value instanceof Secret) return EnvSecrets.text(value.release())
    if (typeof value === 'string') return value.trim()

    return ''
  }
}
