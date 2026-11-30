import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import { BASE_LOCALE } from '@maiyu/shared'

import { CsvExportRefusal } from './_shared.csv-export-refusal.ts'

const i18n = i18nManager.locale(BASE_LOCALE)

test.group('features > csv-export-refusal (unit)', () => {
  test('above the ceiling is 422 EXPORT_LIMIT_EXCEEDED with the ceiling in the message', ({
    assert,
  }) => {
    const refusal = CsvExportRefusal.limitExceeded(i18n, 100_000)

    assert.equal(refusal.status, 422)
    assert.equal(refusal.code, 'EXPORT_LIMIT_EXCEEDED')
    assert.equal(
      refusal.message,
      i18n.t('errors.export_limit', { limit: i18n.formatNumber(100_000) }),
    )
    assert.notInclude(refusal.message, '{limit}')
  })
})
