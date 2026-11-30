import { inject } from '@adonisjs/core'

import type { Either } from '@maiyu/shared'

import { UnitOfWork } from './unit-of-work.ts'

import { TransactionContext } from '#core/transaction-context'

/**
 * The unit of work over Lucid's manually managed transaction
 * (_doc-lib/lucid.md#transactions): it opens, leaves the `trx` in the
 * `TransactionContext` the repositories read, and decides by the `Either`.
 *
 * Called inside another unit it opens a savepoint, not a second transaction
 * (`TransactionContext.begin`): a `left` of the inner one undoes only what the inner one wrote, and
 * a `left` of the outer one undoes both. It is what lets a use case run a sub-flow that has its
 * own unit (and the audit trail of it, `backend.md` §4.17) inside the unit of the caller, and what
 * keeps the same code working under the test's `withGlobalTransaction`
 * (https://lucid.adonisjs.com/docs/transactions, "Savepoints").
 */
@inject()
export class LucidUnitOfWork extends UnitOfWork {
  constructor(private readonly transaction: TransactionContext) {
    super()
  }

  async run<L, R>(work: () => Promise<Either<L, R>>): Promise<Either<L, R>> {
    const trx = await this.transaction.begin()

    try {
      const result = await this.transaction.run(trx, work)

      if (result.isLeft()) await trx.rollback()
      else await trx.commit()

      return result
    } catch (error) {
      await trx.rollback()
      throw error
    }
  }
}
