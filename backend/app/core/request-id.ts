import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'

import app from '@adonisjs/core/services/app'

type TrustFunction = (address: string, distance: number) => boolean

type NodeHandler = (
  request: IncomingMessage,
  response: ServerResponse,
) => unknown

/**
 * The `X-Request-Id` the request keeps, decided on the raw Node request, before Adonis reads it.
 *
 * Why here and not in a middleware: Adonis takes the header as it came (`request.id()`) and the
 * request logger is born with it when the context is created, before any middleware runs
 * (`@adonisjs/http-server` 9.4, `createHttpContext`). The official page says only that the header,
 * "if the client or a proxy sends" it, wins over `createRequestId`
 * (_doc-lib/adonisjs.md#guides/basics/request, https://docs.adonisjs.com/guides/basics/request,
 * "Reading request ID"): there is no filter. Unfiltered, the client writes the id of the log line,
 * of `audit_logs.request_id` (`string(64)`: a longer value made the audited write fail with 500) and
 * of the security line, CRLF and any text included.
 *
 * So the header stands only when the socket peer is a trusted proxy (`trustProxy` of
 * `config/app.ts`, the same list `request.ip()` reads) and the value has the fixed shape; otherwise
 * it is dropped and `generateRequestId` makes a UUID (`createRequestId`). The guard is the shape,
 * not the origin: a trusted proxy that forwards the client's header (Traefik of Coolify,
 * Cloudflare) lets the client pick the id within the shape. The id correlates log lines; it proves
 * neither origin nor uniqueness, and nothing may rely on it for security. The Node server is handed
 * to the ignitor (`bin/server.ts`) and to the test server (`tests/bootstrap.ts`) by the
 * `serverCallback` both `start` accept (`@adonisjs/core` `ignitor/http.d.ts`, `test_utils/http.d.ts`).
 */
export class RequestId {
  static readonly HEADER = 'x-request-id'

  /** A UUID or a proxy's token: ASCII letters, digits, `.`, `_`, `-`, up to the column (64). */
  static readonly SHAPE = /^[A-Za-z0-9._-]{1,64}$/

  /** Whether `value`, received from `peer`, may stand as the request id. */
  static accepts(
    value: string | Array<string> | undefined,
    peer: string | undefined,
    trust: TrustFunction,
  ): boolean {
    if (typeof value !== 'string' || !RequestId.SHAPE.test(value)) return false
    if (peer === undefined) return false

    // Distance 0 is the socket itself: the hop that handed the header over, which may have
    // forwarded it from the client.
    return trust(peer, 0)
  }

  /** Drops the header that may not stand, so Adonis generates the id. */
  static sanitize(request: IncomingMessage, trust: TrustFunction): void {
    const value = request.headers[RequestId.HEADER]
    if (value === undefined) return
    if (RequestId.accepts(value, request.socket.remoteAddress, trust)) return

    delete request.headers[RequestId.HEADER]
  }

  /** `handler` behind the filter. */
  static guard(handler: NodeHandler, trust: TrustFunction): NodeHandler {
    return (request, response) => {
      RequestId.sanitize(request, trust)
      return handler(request, response)
    }
  }

  /**
   * The `serverCallback` of `start`: called after boot, so the config of `config/app.ts` is loaded.
   */
  static server(handler: NodeHandler): Server {
    const trust = app.config.get<TrustFunction>('app.http.trustProxy')

    return createServer(RequestId.guard(handler, trust))
  }
}
