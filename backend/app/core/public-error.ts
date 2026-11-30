import type { I18n } from '@adonisjs/i18n'

import HTTPException from '#exceptions/http.exception'
import type { HTTPExceptionPayload } from '#exceptions/http.exception'

/**
 * What a caught error may tell the client outside the HTTP handler: a socket event, a job's
 * failure record, a stream chunk (SSE, chat), a row of an import report.
 *
 * The global handler already does this for the request (`exceptions/handler.ts`); everything that
 * answers the client by another channel calls this, and never `ErrorMessage.of`, which is the raw
 * text for the log: a driver or provider message carries table, column, value, internal host and
 * API key fragments (_standards/backend.md §5.5,
 * _doc-lib/adonisjs.md#guides/basics/exception-handling,
 * https://docs.adonisjs.com/guides/basics/exception-handling).
 *
 * A known failure (`HTTPException`, the `left` of a use case) passes with its own `code` and the
 * message the use case already translated. Anything else becomes the generic 500 in the language of
 * `i18n`, with the fixed `SERVER_ERROR` code; the caller logs the original before answering.
 */
export class PublicError {
  static of(error: unknown, i18n: Pick<I18n, 't'>): HTTPExceptionPayload {
    if (error instanceof HTTPException) return error.toResponse()

    return HTTPException.InternalServerError(
      i18n.t('errors.internal'),
    ).toResponse()
  }
}
