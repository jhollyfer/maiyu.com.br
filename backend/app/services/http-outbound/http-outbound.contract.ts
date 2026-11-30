import type { Either } from '@maiyu/shared'

export type OutboundMethod =
  'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type OutboundProtocol = 'https:' | 'http:'

export type OutboundOptions = {
  /** Accepted schemes. Default: `https:` only (`_standards/backend.md` §5.3). */
  readonly protocols?: ReadonlyArray<OutboundProtocol>
  /** Accepted ports. Default: the default port of each accepted scheme (443, 80). */
  readonly ports?: ReadonlyArray<number>
  /**
   * Lets the **requested** origin be an internal address. It exists for the target the deploy
   * configures (the MinIO of `docker-compose.yml`, a service on the private network), never for a URL
   * typed by a user. A redirect to another origin loses it. Default: `false`.
   */
  readonly allowPrivate?: boolean
  /** Cap of the whole call, redirects included. Default: 15 s. */
  readonly timeoutMs?: number
  /** Cap of the response body. Default: 5 MiB. */
  readonly maxBytes?: number
}

export type OutboundRequest = {
  readonly method?: OutboundMethod
  /**
   * Sent as given on the requested origin. On a redirect to another origin only `accept`,
   * `accept-language`, `content-type` and `user-agent` go along: every other header (`authorization`,
   * `cookie`, `x-api-key`...) stays behind, since a secret travels under any name.
   */
  readonly headers?: Readonly<Record<string, string>>
  readonly body?: string | Uint8Array
}

export type OutboundResponse = {
  readonly status: number
  /** Header names in lowercase; a repeated header comes joined by `, `. */
  readonly headers: Readonly<Record<string, string>>
  readonly body: Uint8Array
  /** Where the response came from, after the redirects. */
  readonly url: string
}

/**
 * Why the outbound call did not answer. `reason` is for the log: it names the target and the
 * internal address, so it never goes to the client.
 */
export type OutboundError =
  | { readonly code: 'OUTBOUND_TARGET_BLOCKED'; readonly reason: string }
  | { readonly code: 'OUTBOUND_RESPONSE_TOO_LARGE'; readonly maxBytes: number }
  | { readonly code: 'OUTBOUND_TIMEOUT'; readonly timeoutMs: number }
  | { readonly code: 'OUTBOUND_UNAVAILABLE'; readonly reason: string }

/**
 * The single guard of outbound HTTP to an address someone else chose (SSRF,
 * `_standards/backend.md` §5.3 and §5.7 item 9): the webhook a user registers, the import by URL,
 * the link preview.
 *
 * `fetch` straight to that URL lets three things through: a public name that resolves to
 * `169.254.169.254` (the cloud metadata endpoint), a public host that answers `302` to an internal
 * one, and the name that resolves public at check time and internal at connect time (DNS rebinding).
 * This contract checks the scheme, the port and every resolved address at each hop, follows the
 * redirect by hand, connects only to the address it approved and, when the origin changes, keeps
 * only an allowlist of harmless headers.
 *
 * A contract because it is external I/O (DNS and network): the use case injects it and the unit
 * spec passes `HttpOutboundFake`. Every refusal is a `left`, never a `throw`; the use case
 * translates the `code` to its own error.
 */
export abstract class HttpOutboundContract {
  /**
   * Scheme, port and resolved addresses of the URL, without connecting.
   *
   * Only a check of the moment (TOCTOU): a client that connects afterwards on its own (an SDK, a
   * driver, `fetch`) resolves the name again and can land on an internal address the check never
   * saw (DNS rebinding), and follows redirects unchecked. It serves to refuse early (the form that
   * saves a webhook URL); the call itself is only safe through `request`.
   */
  abstract assertOutboundUrl(
    raw: string,
    options?: OutboundOptions,
  ): Promise<Either<OutboundError, URL>>

  /** The call, guarded at each hop, with the body read up to `maxBytes`. */
  abstract request(
    raw: string,
    request?: OutboundRequest,
    options?: OutboundOptions,
  ): Promise<Either<OutboundError, OutboundResponse>>
}
