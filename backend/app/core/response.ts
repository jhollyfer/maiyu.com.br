import type { Readable } from 'node:stream'

import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'

import { CsvFile } from '@maiyu/shared'

/**
 * The API response envelope, backend side (`_standards/architecture.md`
 * §3 and §10).
 *
 * The shape lives in `@maiyu/shared` (`shared/src/responses/envelope.ts`), the
 * same one the frontend uses to convert the body: here the type is only re-exported,
 * so use-cases and the exception handler do not repeat the declaration.
 *
 * `Paginated<T>` is what a listing builds with
 * `{ meta: paginator.getMeta(), data: paginator.all() }`: `all()` keeps `T[]`,
 * and the `any` of `getMeta()` dies at this boundary - the raw paginator would type the
 * response as the class, with `serialize`, `toJSON` and 55 more members.
 */
export type { ErrorEnvelope, Paginated, PaginationMeta } from '@maiyu/shared'

/**
 * The pagination defaults, in one place: the page and size a listing uses
 * when the client does not ask.
 *
 * Here, next to `Paginated<T>`, and not in `validator.ts`, because this is a
 * read default, not an input rule. The ceiling the client may ask for
 * stays in the validator, which is where it is enforced.
 */
export const PAGINATION = { PAGE: 1, PER_PAGE: 20 } as const

/**
 * Instant on the wire: the text Luxon's `toJSON()` produces (`toISO()`, with the
 * process time zone offset), the same one Lucid put in the response when
 * serializing the column. The presenter receives a `Date` from the entity and returns this, and
 * the response format does not change when swapping the model for the entity
 * (the shared `ResponseRule.datetime()` accepts `Z` and `±hh:mm`).
 */
export class WireDate {
  static iso(value: Date): string {
    const text = DateTime.fromJSDate(value).toISO()
    if (text === null) return value.toISOString()
    return text
  }

  static isoOrNull(value: Date | null): string | null {
    if (value === null) return null
    return WireDate.iso(value)
  }

  /**
   * The calendar day of an instant, `YYYY-MM-DD`, in the process time zone (`TZ`, the zone of every
   * house system and of the database session, DECISIONS.md #393): the day a `date` column stores and
   * the one `z.iso.date()` of the shared response accepts. A day is not an instant: as text it does
   * not move with the reader's zone. Port of the simple-hub `IsoDate.day`.
   */
  static day(value: Date): string {
    const text = DateTime.fromJSDate(value).toISODate()
    if (text === null) throw new RangeError('WireDate.day: invalid Date')
    return text
  }

  static dayOrNull(value: Date | null): string | null {
    if (value === null) return null
    return WireDate.day(value)
  }

  /**
   * A date of the validated payload as the `Date` the entity holds: the Luxon `DateTime` that the
   * global `vine.date()` transform delivers (`#core/validator`), or the ISO 8601 text of a field the
   * schema keeps as text (`z.iso.date()`, `z.iso.datetime()`). Absent stays absent, `null` stays
   * `null`: in an update the first means "leave alone" and the second "clear". An invalid text throws:
   * the validator already refused it, so reaching here is a schema that lost its rule. Port of the
   * simple-hub `dateFromISO`, repeated in fifteen use cases there.
   */
  static fromPayload(value: DateTime | string): Date
  static fromPayload(value: DateTime | string | null): Date | null
  static fromPayload(
    value: DateTime | string | null | undefined,
  ): Date | null | undefined
  static fromPayload(
    value: DateTime | string | null | undefined,
  ): Date | null | undefined {
    if (value === null || value === undefined) return value

    let date = value
    if (typeof date === 'string') date = DateTime.fromISO(date)
    if (!date.isValid)
      throw new RangeError(`WireDate.fromPayload: ${date.invalidReason}`)
    return date.toJSDate()
  }

  /**
   * A date of the validated payload as the calendar day a `date` column stores, `YYYY-MM-DD` in the
   * process time zone, the same one Lucid writes the column with. Absent stays absent. Port of the
   * adacaibs `calendarDate`, repeated in the create and update of every resource with a day.
   */
  static payloadDay(value: DateTime | string): string
  static payloadDay(value: DateTime | string | undefined): string | undefined
  static payloadDay(value: DateTime | string | undefined): string | undefined {
    if (value === undefined) return undefined
    return WireDate.day(WireDate.fromPayload(value))
  }
}

/**
 * The file response of a CSV export (`backend.md` §4.5, "Resposta de arquivo"): the three headers in
 * one place, never repeated per export controller. The body is the stream `CsvExportService.stream`
 * builds (`#services/csv-export/csv-export.service`): AdonisJS starts reading it only after the
 * handler and the middleware finish, and handles backpressure and cleanup
 * (_doc-lib/adonisjs.md#guides/basics/response, https://docs.adonisjs.com/guides/basics/response,
 * "Streaming responses"). The use case refuses an export above the ceiling before the controller gets
 * here, so a `422` is still possible: once the stream starts the status is already `200`.
 */
export class CsvResponse {
  static send(
    response: HttpContext['response'],
    filename: string,
    body: Readable,
  ): void {
    response.header('Content-Type', 'text/csv; charset=utf-8')
    response.header('Content-Disposition', CsvFile.disposition(filename))
    // The export is the tenant's data under a session: no proxy keeps a copy (backend.md §4.10).
    response.header('Cache-Control', 'no-store')
    response.stream(body)
  }
}
