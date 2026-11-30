import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import { BASE_LOCALE } from '@maiyu/shared'

import { OrderingRefusal } from './_shared.ordering-refusal.ts'

const i18n = i18nManager.locale(BASE_LOCALE)

test.group('features > ordering-refusal (unit)', () => {
  test('each refusal is 422 with its code and the offending ids on the `ids` field', ({
    assert,
  }) => {
    const facts = [
      { code: 'ORDERING_REPEATED', ids: ['a', 'c'] },
      { code: 'ORDERING_MISSING', ids: ['b'] },
      { code: 'ORDERING_FOREIGN', ids: ['z'] },
    ] as const

    for (const fact of facts) {
      const refusal = OrderingRefusal.http(fact, i18n)

      assert.equal(refusal.status, 422)
      assert.equal(refusal.code, fact.code)
      assert.equal(refusal.message, i18n.t('errors.ordering'))
      assert.include(refusal.errors?.ids ?? '', fact.ids.join(', '))
      assert.notInclude(refusal.errors?.ids ?? '', '{ids}')
    }
  })

  test('each refusal says something different on the field', ({ assert }) => {
    const messages = new Set(
      (
        ['ORDERING_REPEATED', 'ORDERING_MISSING', 'ORDERING_FOREIGN'] as const
      ).map(
        (code) => OrderingRefusal.http({ code, ids: [] }, i18n).errors?.ids,
      ),
    )

    assert.equal(messages.size, 3)
  })
})
