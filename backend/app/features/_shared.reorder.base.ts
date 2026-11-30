import { HttpContext } from '@adonisjs/core/http'

import { left, right, type Either } from '@maiyu/shared'

import {
  Ordering,
  type OrderingFact,
} from '#domain/shared/ordering.value-object'
import type HTTPException from '#exceptions/http.exception'

/** What the use case receives: the parent of the list and the whole list in the new order. */
export type ReorderPayload = {
  readonly parentId: string
  readonly ids: ReadonlyArray<string>
}

/** The decision the store runs on the children it read: the new order, or the fact that refuses it. */
export type ReorderDecision = (
  current: ReadonlyArray<string>,
) => Either<OrderingFact, Ordering>

/**
 * What the base needs from the resource repository: one method, because the read and the write are
 * one transaction. Inside it the store takes the parent's order lock (`Positions.lock`) **before**
 * reading, reads the ids of the children the request may write (`_standards/backend.md` §4.14),
 * hands them to `decide` and, when the answer is an order, writes it (`Positions.reorder`). It
 * answers what `decide` answered, and `null` when the request does not reach the parent, the 404.
 * Read outside that transaction, a child created between the read and the write would keep the
 * position it was born with and repeat one of the list.
 */
export type ReorderStore = {
  reorder(
    parentId: string,
    decide: ReorderDecision,
  ): Promise<Either<OrderingFact, Ordering> | null>
}

/**
 * The `PATCH /reorder` of every resource with a user-chosen order, written once over the repository
 * (`_standards/backend.md` §4.7, "Ordem escolhida pelo usuário"; template method, one inheritance
 * level, `_standards/domain.md` §11.1). The body is the **whole** list of ids in the new order
 * (`ReorderValidator`), and the position of each is its index.
 *
 * The base keeps the flow: hand the store the decision, in which `Ordering` refuses the list
 * that repeats an id, brings one of another parent or leaves one out, write, and log and translate
 * the unexpected failure. Who may call the action stays in the controller and in the route group.
 * The subclass injects the repository and the translator and writes `notFound()` and `failure()`
 * with literal arguments, and `refused()` as `OrderingRefusal.http(fact, this.i18n)`: the OpenAPI
 * generator reads the `code` of each answer from the use case and from the refusal it imports.
 * `output()` is the response, usually the list read again by the presenter.
 *
 * The lookup and the write share one transaction and the parent's order lock (`ReorderStore`), so
 * a list that went stale while another write held the order is refused (`ORDERING_MISSING`),
 * never written over the new child.
 */
export abstract class ReorderUseCaseBase<Output> {
  /** `[<module>/<resource> > reorder][error]`. */
  protected abstract readonly logTag: string
  protected abstract readonly repository: ReorderStore

  protected abstract notFound(): HTTPException

  /** The 422 of the refused list: `OrderingRefusal.http(fact, this.i18n)`. */
  protected abstract refused(fact: OrderingFact): HTTPException

  protected abstract failure(): HTTPException

  protected abstract output(
    ids: ReadonlyArray<string>,
  ): Output | Promise<Output>

  async execute({
    parentId,
    ids,
  }: ReorderPayload): Promise<Either<HTTPException, Output>> {
    try {
      const outcome = await this.repository.reorder(parentId, (current) =>
        Ordering.of(current, ids),
      )
      if (outcome === null) return left(this.notFound())
      if (outcome.isLeft()) return left(this.refused(outcome.value))

      return right(await this.output(outcome.value.ids))
    } catch (error) {
      HttpContext.getOrFail().logger.error({ err: error }, this.logTag)

      return left(this.failure())
    }
  }
}
