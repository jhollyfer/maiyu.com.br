import { defineConfig, syncDestination, targets } from '@adonisjs/core/logger'
import app from '@adonisjs/core/services/app'

import LogRedact from '#core/log-redact'
import env from '#start/env'

/**
 * The synchronous destination, only outside production: in production there is no destination to build,
 * and `syncDestination()` is asynchronous - the ternary forced an `await` inside the
 * configuration literal for a value that half the environments discard.
 */
let destination: Awaited<ReturnType<typeof syncDestination>> | undefined
if (!app.inProduction) destination = await syncDestination()

const loggerConfig = defineConfig({
  /**
   * Default logger name used by ctx.logger and app logger calls.
   */
  default: 'app',

  loggers: {
    app: {
      /**
       * Toggle this logger on/off.
       */
      enabled: true,

      /**
       * The name that appears in every log record.
       *
       * Literal, and not `env.get('APP_NAME')` as it came from the Adonis skeleton:
       * it is the application name, and it does not change from environment to environment -
       * an environment variable for a fixed value is configuration nobody
       * chooses, and that still forces the Dockerfile build stage to
       * invent it just so the schema passes.
       */
      name: 'maiyu',

      /**
       * Minimum level to output (trace, debug, info, warn, error, fatal).
       */
      level: env.get('LOG_LEVEL'),

      /**
       * What never goes into the log, even if someone passes the whole object: the list and
       * why it goes three levels deep are in `LogRedact` (`app/core/log-redact.ts`).
       *
       * Today nothing here logs body, header or cookie: the use cases'
       * `logger.error({ err })` carries only the error, and the error's own fields
       * that hold row values (`detail`, `where`, `parameters` of the database driver)
       * are on the list too. Beyond those it is the net for the first
       * `logger.info({ payload })` that someone writes, which is when the leak is
       * born silently.
       */
      redact: {
        paths: LogRedact.paths(),
        censor: LogRedact.CENSOR,
      },

      /**
       * Use sync destination in non-production for immediate flush.
       */
      destination: destination,

      /**
       * Configure where logs are written.
       */
      transport: {
        targets: [targets.file({ destination: 1 })],
      },
    },
  },
})

export default loggerConfig

/**
 * Inferring types for the list of loggers you have configured
 * in your application.
 */
declare module '@adonisjs/core/types' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type -- declaration merging requires `interface`, which adds no members here
  export interface LoggersList extends InferLoggers<typeof loggerConfig> {}
}
