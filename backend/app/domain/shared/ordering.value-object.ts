import { left, right, type Either } from '@maiyu/shared'

/** One row's place in the order: the key and the index the user put it at. */
export type Position = { readonly id: string; readonly position: number }

/**
 * What a new order refuses, as a fact (`_standards/domain.md` §2): the list repeats an id, brings
 * one of another parent, or leaves one of this parent out. Each carries the offending ids, which the
 * `422` shows on the field that sent the list (`OrderingRefusal`).
 */
export type OrderingRepeated = {
  readonly code: 'ORDERING_REPEATED'
  readonly ids: ReadonlyArray<string>
}
export type OrderingForeign = {
  readonly code: 'ORDERING_FOREIGN'
  readonly ids: ReadonlyArray<string>
}
export type OrderingMissing = {
  readonly code: 'ORDERING_MISSING'
  readonly ids: ReadonlyArray<string>
}
export type OrderingFact = OrderingRepeated | OrderingForeign | OrderingMissing

/**
 * A user-chosen order of the children of one parent (`_standards/backend.md` §4.7, "Ordem escolhida
 * pelo usuário"): the `PATCH /reorder` sends the **whole** list of ids in the new order, and the
 * position of each is its index. The whole list, and not a move of one item, because it leaves no
 * gap in the numbering and no "which parent" question: an id outside the parent is refused here.
 *
 * Immutable, as every value object (`_standards/domain.md` §3). From the lowcodejs `reorder` (absolute
 * positions), simplified to the whole list.
 */
export class Ordering {
  private constructor(readonly ids: ReadonlyArray<string>) {}

  /**
   * The new order of `current` (the ids the parent has now, from the repository) as `sent`. The
   * first refusal wins in this order: repeated, foreign, missing.
   */
  static of(
    current: ReadonlyArray<string>,
    sent: ReadonlyArray<string>,
  ): Either<OrderingFact, Ordering> {
    const seen = new Set<string>()
    const repeated = new Set<string>()

    for (const id of sent) {
      if (seen.has(id)) repeated.add(id)
      seen.add(id)
    }

    if (repeated.size > 0)
      return left({ code: 'ORDERING_REPEATED', ids: [...repeated] })

    const children = new Set(current)
    const foreign = sent.filter((id) => !children.has(id))

    if (foreign.length > 0)
      return left({ code: 'ORDERING_FOREIGN', ids: foreign })

    const missing = current.filter((id) => !seen.has(id))

    if (missing.length > 0)
      return left({ code: 'ORDERING_MISSING', ids: missing })

    return right(new Ordering([...sent]))
  }

  /** Each id with its index, what `Positions.reorder` writes. */
  positions(): ReadonlyArray<Position> {
    return this.ids.map((id, position) => ({ id, position }))
  }
}
