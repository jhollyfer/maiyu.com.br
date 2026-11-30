import { left, right, type Either } from '@maiyu/shared'

import {
  HttpOutboundContract,
  type OutboundError,
  type OutboundOptions,
  type OutboundRequest,
  type OutboundResponse,
} from '#services/http-outbound/http-outbound.contract'

/** One call the use case made, for the spec to assert on. */
export type OutboundCall = {
  readonly url: string
  readonly request: OutboundRequest
  readonly options: OutboundOptions
}

/**
 * The outbound double for the use case's unit spec: no DNS and no network.
 *
 * It answers what the spec programmed for the exact URL (`respond`, `fail`) and records each call
 * (`calls`). A URL with nothing programmed is `OUTBOUND_UNAVAILABLE`, so a spec that forgot to
 * program the answer fails instead of passing on an empty response. It honors the same `Either` as
 * `HttpOutboundService` (`_standards/backend.md` §5.3): the guard itself is proved in
 * `http-outbound.unit.spec.ts` and `http-outbound.e2e.spec.ts`, not here.
 */
export class HttpOutboundFake extends HttpOutboundContract {
  readonly calls: OutboundCall[] = []

  private readonly answers = new Map<
    string,
    Either<OutboundError, OutboundResponse>
  >()

  respond(
    url: string,
    response: Partial<Omit<OutboundResponse, 'url'>> = {},
  ): void {
    this.answers.set(
      url,
      right({
        status: response.status ?? 200,
        headers: response.headers ?? {},
        body: response.body ?? new Uint8Array(),
        url,
      }),
    )
  }

  fail(url: string, error: OutboundError): void {
    this.answers.set(url, left(error))
  }

  assertOutboundUrl(raw: string): Promise<Either<OutboundError, URL>> {
    const url = URL.parse(raw)
    if (!url) {
      return Promise.resolve(
        left({ code: 'OUTBOUND_TARGET_BLOCKED', reason: 'invalid address' }),
      )
    }

    const answer = this.answers.get(raw)
    if (answer?.isLeft()) return Promise.resolve(left(answer.value))

    return Promise.resolve(right(url))
  }

  request(
    raw: string,
    request: OutboundRequest = {},
    options: OutboundOptions = {},
  ): Promise<Either<OutboundError, OutboundResponse>> {
    this.calls.push({ url: raw, request, options })

    return Promise.resolve(
      this.answers.get(raw) ??
        left({ code: 'OUTBOUND_UNAVAILABLE', reason: `no answer for ${raw}` }),
    )
  }
}
