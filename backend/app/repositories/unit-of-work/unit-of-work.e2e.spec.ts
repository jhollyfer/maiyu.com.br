import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'

import { left, right } from '@maiyu/shared'

import { LucidUnitOfWork } from './unit-of-work.lucid.ts'

import { TransactionContext } from '#core/transaction-context'
import { resetDatabase } from '#tests/http-fixtures'

/**
 * A write inside the unit, through the client the repositories use. `rate_limits` because it is
 * a table the kit itself creates, with no foreign key to fill.
 */
async function insertRow(
  context: TransactionContext,
  key: string,
): Promise<void> {
  await context
    .client()
    .insertQuery()
    .table('rate_limits')
    .insert({ key, points: 1 })
}

test.group('LucidUnitOfWork', (group) => {
  group.each.setup(() => resetDatabase())

  test('right commits the write', async ({ assert }) => {
    const unit = await app.container.make(LucidUnitOfWork)
    const context = await app.container.make(TransactionContext)

    const result = await unit.run(async () => {
      await insertRow(context, 'Xadrez')
      return right(true)
    })

    assert.isTrue(result.isRight())
    assert.lengthOf(await db.from('rate_limits').where('key', 'Xadrez'), 1)
  })

  test('left undoes the write without throw', async ({ assert }) => {
    const unit = await app.container.make(LucidUnitOfWork)
    const context = await app.container.make(TransactionContext)

    const result = await unit.run(async () => {
      await insertRow(context, 'Damas')
      return left('RECUSADO')
    })

    assert.isTrue(result.isLeft())
    assert.lengthOf(await db.from('rate_limits').where('key', 'Damas'), 0)
  })

  test('an exception undoes the write and rises', async ({ assert }) => {
    const unit = await app.container.make(LucidUnitOfWork)
    const context = await app.container.make(TransactionContext)

    await assert.rejects(() =>
      unit.run(async () => {
        await insertRow(context, 'Dominó')
        throw new Error('bug')
      }),
    )
    assert.lengthOf(await db.from('rate_limits').where('key', 'Dominó'), 0)
  })

  test('nested: the left of the inner unit undoes only the savepoint', async ({
    assert,
  }) => {
    const unit = await app.container.make(LucidUnitOfWork)
    const context = await app.container.make(TransactionContext)

    const result = await unit.run(async () => {
      await insertRow(context, 'Outer')
      const inner = await unit.run(async () => {
        await insertRow(context, 'Inner')
        return left('RECUSADO')
      })
      assert.isTrue(inner.isLeft())
      // After the savepoint the outer transaction is still the one the repositories read.
      await insertRow(context, 'After')
      return right(true)
    })

    assert.isTrue(result.isRight())
    assert.lengthOf(await db.from('rate_limits').where('key', 'Outer'), 1)
    assert.lengthOf(await db.from('rate_limits').where('key', 'After'), 1)
    assert.lengthOf(await db.from('rate_limits').where('key', 'Inner'), 0)
  })

  test('nested: the left of the outer unit undoes the savepoint too', async ({
    assert,
  }) => {
    const unit = await app.container.make(LucidUnitOfWork)
    const context = await app.container.make(TransactionContext)

    const result = await unit.run(async () => {
      await insertRow(context, 'Outer')
      const inner = await unit.run(async () => {
        await insertRow(context, 'Inner')
        return right(true)
      })
      assert.isTrue(inner.isRight())
      return left('RECUSADO')
    })

    assert.isTrue(result.isLeft())
    assert.lengthOf(await db.from('rate_limits').where('key', 'Outer'), 0)
    assert.lengthOf(await db.from('rate_limits').where('key', 'Inner'), 0)
  })

  test('nested: an exception of the inner unit undoes only the savepoint and rises', async ({
    assert,
  }) => {
    const unit = await app.container.make(LucidUnitOfWork)
    const context = await app.container.make(TransactionContext)

    const result = await unit.run(async () => {
      await insertRow(context, 'Outer')
      await assert.rejects(() =>
        unit.run(async () => {
          await insertRow(context, 'Inner')
          throw new Error('bug')
        }),
      )
      return right(true)
    })

    assert.isTrue(result.isRight())
    assert.lengthOf(await db.from('rate_limits').where('key', 'Outer'), 1)
    assert.lengthOf(await db.from('rate_limits').where('key', 'Inner'), 0)
  })
})

/**
 * The test helper that wraps each test in a global transaction: the unit then opens inside it, and
 * what it decides still holds (https://lucid.adonisjs.com/docs/transactions, "Savepoints").
 */
test.group('LucidUnitOfWork under withGlobalTransaction', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('the left still undoes its own write and the right keeps it', async ({
    assert,
  }) => {
    const unit = await app.container.make(LucidUnitOfWork)
    const context = await app.container.make(TransactionContext)

    const refused = await unit.run(async () => {
      await insertRow(context, 'Refused')
      return left('RECUSADO')
    })
    const kept = await unit.run(async () => {
      await insertRow(context, 'Kept')
      return right(true)
    })

    assert.isTrue(refused.isLeft())
    assert.isTrue(kept.isRight())
    assert.lengthOf(await db.from('rate_limits').where('key', 'Refused'), 0)
    assert.lengthOf(await db.from('rate_limits').where('key', 'Kept'), 1)
  })

  test('nested inside it, the inner left undoes only the inner write', async ({
    assert,
  }) => {
    const unit = await app.container.make(LucidUnitOfWork)
    const context = await app.container.make(TransactionContext)

    await unit.run(async () => {
      await insertRow(context, 'Outer')
      await unit.run(async () => {
        await insertRow(context, 'Inner')
        return left('RECUSADO')
      })
      return right(true)
    })

    assert.lengthOf(await db.from('rate_limits').where('key', 'Outer'), 1)
    assert.lengthOf(await db.from('rate_limits').where('key', 'Inner'), 0)
  })
})
