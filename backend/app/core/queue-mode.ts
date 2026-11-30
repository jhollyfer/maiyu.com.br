import { drivers } from '@adonisjs/queue'
import type { QueueConfig } from '@adonisjs/queue/types'

/** Selects the adapter once for the queue and the mail messenger. */
export default class QueueMode {
  static adapters(
    redisUrl: string | undefined,
    smtpHost: string,
  ): {
    default: 'redis' | 'database' | 'sync'
    adapters: QueueConfig['adapters']
  } {
    const sync = drivers.sync()
    if (redisUrl?.trim()) {
      return {
        default: 'redis',
        adapters: { sync, redis: drivers.redis({ connectionName: 'main' }) },
      }
    }

    if (smtpHost.trim()) {
      return {
        default: 'database',
        adapters: { sync, database: drivers.database() },
      }
    }

    return { default: 'sync', adapters: { sync } }
  }
}
