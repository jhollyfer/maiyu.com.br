import type { I18n } from '@adonisjs/i18n'

import type { OrderingFact } from '#domain/shared/ordering.value-object'
import HTTPException from '#exceptions/http.exception'
import { RefusalBase, type RefusalTable } from '#features/_shared.refusal.base'

/**
 * Each refusal of a user-chosen order as an HTTP response (`_standards/domain.md` §2,
 * `_standards/backend.md` §4.7, "Ordem escolhida pelo usuário"): `422` on `ids`, the body field of
 * every `PATCH /reorder` (`ReorderValidator`), with the offending ids in the message, so the
 * screen that sent a stale list knows which rows to read again.
 */
export class OrderingRefusal extends RefusalBase {
  private static readonly TABLE = {
    ORDERING_REPEATED: (fact, i18n) =>
      HTTPException.UnprocessableEntity(
        i18n.t('errors.ordering'),
        'ORDERING_REPEATED',
        {
          ids: i18n.t('errors.ordering_repeated_field', {
            ids: fact.ids.join(', '),
          }),
        },
      ),
    ORDERING_FOREIGN: (fact, i18n) =>
      HTTPException.UnprocessableEntity(
        i18n.t('errors.ordering'),
        'ORDERING_FOREIGN',
        {
          ids: i18n.t('errors.ordering_foreign_field', {
            ids: fact.ids.join(', '),
          }),
        },
      ),
    ORDERING_MISSING: (fact, i18n) =>
      HTTPException.UnprocessableEntity(
        i18n.t('errors.ordering'),
        'ORDERING_MISSING',
        {
          ids: i18n.t('errors.ordering_missing_field', {
            ids: fact.ids.join(', '),
          }),
        },
      ),
  } satisfies RefusalTable<OrderingFact>

  static http(fact: OrderingFact, i18n: I18n): HTTPException {
    return OrderingRefusal.translate(
      OrderingRefusal.TABLE,
      fact.code,
      fact,
      i18n,
    )
  }
}
