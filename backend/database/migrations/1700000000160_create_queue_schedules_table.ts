import { BaseSchema } from '@adonisjs/lucid/schema'

/** PostgreSQL schema of the pinned Adonis queue 0.7 database adapter. */
export default class extends BaseSchema {
  override up(): Promise<void> {
    this.schema.createTable('queue_schedules', (table) => {
      table.string('id', 255).primary()
      table.string('status', 50).notNullable().defaultTo('active')
      table.string('name', 255).notNullable()
      table.text('payload').notNullable()
      table.string('cron_expression', 255).nullable()
      table.bigInteger('every_ms').nullable()
      table.string('timezone', 100).notNullable().defaultTo('UTC')
      table.bigInteger('from_date').nullable()
      table.bigInteger('to_date').nullable()
      table.integer('run_limit').nullable()
      table.integer('run_count').notNullable().defaultTo(0)
      table.bigInteger('next_run_at').nullable()
      table.bigInteger('last_run_at').nullable()
      table.bigInteger('created_at').notNullable()
      table.index(['status', 'next_run_at'])
    })
    return Promise.resolve()
  }

  override down(): Promise<void> {
    this.schema.dropTable('queue_schedules')
    return Promise.resolve()
  }
}
