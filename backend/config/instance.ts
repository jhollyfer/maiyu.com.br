import env from '#start/env'

/**
 * Which build this process runs (DECISIONS.md #963): `GIT_COMMIT` and `BUILD_TIME`, read here and nowhere
 * else (`_standards/backend.md` §6), and the environment. The image takes both as build arguments
 * (`Dockerfile-production`); on Coolify `GIT_COMMIT=$SOURCE_COMMIT` in the resource's variables gives the
 * deployed commit without the build argument (_doc-lib/coolify.md#applications/configuration/environment-variables,
 * https://coolify.io/docs/applications/configuration/environment-variables, "SOURCE_COMMIT"). Empty is
 * `null`: an image built without the value says "unknown". A class so the container hands it to the use
 * case and a spec swaps it, as `AuditConfig`.
 */
export class InstanceConfig {
  constructor(
    readonly commit: string | null = InstanceConfig.valueOf(
      env.get('GIT_COMMIT'),
    ),
    readonly buildTime: string | null = InstanceConfig.valueOf(
      env.get('BUILD_TIME'),
    ),
    readonly environment: string = env.get('NODE_ENV'),
  ) {}

  /** A key with only spaces is as empty as an absent one, the rule of every block (`EnvBlocks`). */
  private static valueOf(value: string | undefined): string | null {
    const text = value?.trim() ?? ''
    return text || null
  }
}
