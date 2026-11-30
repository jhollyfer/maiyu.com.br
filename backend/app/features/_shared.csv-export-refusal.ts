import type { I18n } from '@adonisjs/i18n'

import HTTPException from '#exceptions/http.exception'

/**
 * The refusal of every CSV export of the API (`backend.md` §4.5): the filtered set has more rows than
 * one file holds. A `422` before the stream opens, with the ceiling in the reader's language, so the
 * screen asks for a narrower filter instead of a download that dies halfway.
 */
export class CsvExportRefusal {
  /** `limit` is the ceiling the use case compared with, `CsvExportService.LIMIT` by default. */
  static limitExceeded(i18n: I18n, limit: number): HTTPException {
    return HTTPException.UnprocessableEntity(
      i18n.t('errors.export_limit', { limit: i18n.formatNumber(limit) }),
      'EXPORT_LIMIT_EXCEEDED',
    )
  }
}
