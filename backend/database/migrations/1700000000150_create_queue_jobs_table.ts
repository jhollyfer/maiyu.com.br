import { BaseSchema } from '@adonisjs/lucid/schema'

/** PostgreSQL schema of the pinned Adonis queue 0.7 database adapter. */
export default class extends BaseSchema {
  override up(): Promise<void> {
    this.schema.createTable('queue_jobs', (table) => {
      table.string('id', 255).notNullable()
      table.string('queue', 255).notNullable()
      table
        .enum('status', ['pending', 'active', 'delayed', 'completed', 'failed'])
        .notNullable()
      table.text('data').notNullable()
      table.bigInteger('score').nullable()
      table.string('worker_id', 255).nullable()
      table.bigInteger('acquired_at').nullable()
      table.bigInteger('execute_at').nullable()
      table.bigInteger('finished_at').nullable()
      table.text('error').nullable()
      table.string('dedup_id', 510).nullable()
      table.bigInteger('dedup_at').nullable()
      table.bigInteger('dedup_ttl').nullable()
      table.primary(['id', 'queue'])
      table.index(['queue', 'status', 'score'])
      table.index(['queue', 'status', 'execute_at'])
      table.index(['queue', 'status', 'finished_at'])
      table.unique(['queue', 'dedup_id'], {
        indexName: 'queue_jobs_dedup_uidx',
        useConstraint: false,
      })
    })
    return Promise.resolve()
  }

  override down(): Promise<void> {
    this.schema.dropTable('queue_jobs')
    return Promise.resolve()
  }
}
