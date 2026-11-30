/**
 * The message of any caught error, for a log line or a report. `catch` hands over
 * `unknown`, and interpolating a non-`Error` straight into a template comes out
 * `[object Object]`. Lives in `core/` because commands and services both need it
 * (_standards/architecture.md §6, DECISIONS #340).
 *
 * The raw text is for the log only: what reaches a client by socket, job or stream
 * goes through `PublicError.of` (`core/public-error.ts`).
 */
export default class ErrorMessage {
  static of(error: unknown): string {
    if (error instanceof Error) return error.message

    return String(error)
  }
}
