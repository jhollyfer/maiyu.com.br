import type { LookupAddress } from 'node:dns'
import { lookup } from 'node:dns/promises'
import { once } from 'node:events'
import {
  request as httpRequest,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type OutgoingHttpHeaders,
} from 'node:http'
import { request as httpsRequest } from 'node:https'
import { BlockList, type LookupFunction } from 'node:net'

import { left, right, type Either } from '@maiyu/shared'

import {
  HttpOutboundContract,
  type OutboundError,
  type OutboundOptions,
  type OutboundProtocol,
  type OutboundRequest,
  type OutboundResponse,
} from '#services/http-outbound/http-outbound.contract'

/**
 * Internal targets, refused unless the requested origin is allowed to be private.
 *
 * `BlockList` from `node:net` matches the IPv4-mapped IPv6 against the IPv4 rules
 * (`::ffff:127.0.0.1`), the classic loopback disguise (_doc-lib/nodejs.md#api/net,
 * https://nodejs.org/docs/latest-v24.x/api/net.html, `blockList.check`).
 */
const PRIVATE_TARGETS = new BlockList()

PRIVATE_TARGETS.addSubnet('0.0.0.0', 8, 'ipv4') // "this network"; many stacks read 0.0.0.0 as loopback
PRIVATE_TARGETS.addSubnet('10.0.0.0', 8, 'ipv4') // RFC 1918
PRIVATE_TARGETS.addSubnet('100.64.0.0', 10, 'ipv4') // CGNAT
PRIVATE_TARGETS.addSubnet('127.0.0.0', 8, 'ipv4') // loopback
PRIVATE_TARGETS.addSubnet('169.254.0.0', 16, 'ipv4') // link-local: 169.254.169.254 is the cloud metadata
PRIVATE_TARGETS.addSubnet('172.16.0.0', 12, 'ipv4') // RFC 1918
PRIVATE_TARGETS.addSubnet('192.0.0.0', 24, 'ipv4') // IETF protocol assignments
PRIVATE_TARGETS.addSubnet('192.168.0.0', 16, 'ipv4') // RFC 1918
PRIVATE_TARGETS.addSubnet('198.18.0.0', 15, 'ipv4') // benchmark
PRIVATE_TARGETS.addSubnet('224.0.0.0', 4, 'ipv4') // multicast
PRIVATE_TARGETS.addSubnet('240.0.0.0', 4, 'ipv4') // reserved and broadcast
PRIVATE_TARGETS.addAddress('::', 'ipv6') // unspecified
PRIVATE_TARGETS.addAddress('::1', 'ipv6') // loopback
PRIVATE_TARGETS.addSubnet('::', 96, 'ipv6') // IPv4-compatible (deprecated): `[::127.0.0.1]`
PRIVATE_TARGETS.addSubnet('::ffff:0:0:0', 96, 'ipv6') // IPv4-translated (SIIT, RFC 6145): `::ffff:0:a.b.c.d`
PRIVATE_TARGETS.addSubnet('64:ff9b::', 96, 'ipv6') // NAT64
PRIVATE_TARGETS.addSubnet('64:ff9b:1::', 48, 'ipv6') // local-use NAT64 (RFC 8215)
PRIVATE_TARGETS.addSubnet('100::', 64, 'ipv6') // discard
PRIVATE_TARGETS.addSubnet('2001::', 32, 'ipv6') // Teredo: carries an IPv4 inside
PRIVATE_TARGETS.addSubnet('2001:db8::', 32, 'ipv6') // documentation
PRIVATE_TARGETS.addSubnet('2002::', 16, 'ipv6') // 6to4: carries an IPv4 inside
PRIVATE_TARGETS.addSubnet('fc00::', 7, 'ipv6') // unique local
PRIVATE_TARGETS.addSubnet('fe80::', 10, 'ipv6') // link-local
PRIVATE_TARGETS.addSubnet('fec0::', 10, 'ipv6') // site-local (deprecated, still routed inside)
PRIVATE_TARGETS.addSubnet('ff00::', 8, 'ipv6') // multicast

const DEFAULT_PROTOCOLS: ReadonlyArray<OutboundProtocol> = ['https:']

const DEFAULT_PORTS = new Map<string, number>([
  ['https:', 443],
  ['http:', 80],
])

/** `dns.lookup` family -> `BlockList` type. */
const ADDRESS_TYPES = new Map<number, 'ipv4' | 'ipv6'>([
  [4, 'ipv4'],
  [6, 'ipv6'],
])

/** The redirect is the classic bypass; three hops cover a real `http -> https -> www` chain. */
const MAX_REDIRECTS = 3

const DEFAULT_TIMEOUT_MS = 15_000

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024

const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308])

/**
 * The only request headers that cross to another origin on a redirect. An allowlist and not a list
 * of credentials: a secret travels under any name (`X-Api-Key`, `X-Signature`), and the guard cannot
 * know them all.
 */
const CROSS_ORIGIN_HEADERS = new Set([
  'accept',
  'accept-language',
  'content-type',
  'user-agent',
])

/** An approved hop: the target and the addresses the socket may connect to (`null`: any). */
type ApprovedHop = {
  readonly url: URL
  readonly addresses: ReadonlyArray<LookupAddress> | null
}

/**
 * The SSRF guard over `node:http` and `node:https`, with no dependency: `request` takes the
 * `lookup` the socket uses to resolve the host (_doc-lib/nodejs.md#api/http,
 * https://nodejs.org/docs/latest-v24.x/api/http.html, `http.request` options), and the one given
 * here answers only with the addresses already approved, so the name is resolved once and the
 * connection goes to what was checked. `dns.lookup` and not `dns.resolve*` because it is what the
 * socket would use, `/etc/hosts` included (_doc-lib/nodejs.md#api/dns,
 * https://nodejs.org/docs/latest-v24.x/api/dns.html).
 *
 * `http.request` follows no redirect by itself, so each hop goes through `approve` again.
 */
export default class HttpOutboundService extends HttpOutboundContract {
  async assertOutboundUrl(
    raw: string,
    options: OutboundOptions = {},
  ): Promise<Either<OutboundError, URL>> {
    const signal = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS)
    const hop = await this.approve(
      raw,
      options,
      options.allowPrivate === true,
      signal,
    )
    if (hop.isLeft()) return left(hop.value)

    return right(hop.value.url)
  }

  async request(
    raw: string,
    request: OutboundRequest = {},
    options: OutboundOptions = {},
  ): Promise<Either<OutboundError, OutboundResponse>> {
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    const signal = AbortSignal.timeout(timeoutMs)
    let origin: string | null = null
    let target = raw
    let current = request

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const sameOrigin = origin === null || this.originOf(target) === origin
      const approved = await this.approve(
        target,
        options,
        options.allowPrivate === true && sameOrigin,
        signal,
      )
      if (approved.isLeft()) return left(approved.value)

      const url = approved.value.url
      origin ??= url.origin

      const sent = await this.send(approved.value, current, sameOrigin, signal)
      if (sent.isLeft())
        return left(this.failure(sent.value, signal, timeoutMs))

      const message = sent.value
      const status = message.statusCode ?? 0
      const location = message.headers.location

      if (!REDIRECT_STATUS.has(status) || !location) {
        return this.answer(url, message, options, signal, timeoutMs)
      }

      // The redirect body is never read: drop the socket instead of downloading it.
      message.destroy()
      const next = URL.parse(location, url)
      if (!next) return left(this.blocked('invalid redirect address'))
      target = next.href

      // 303 always, and 301/302 after a POST, become a GET without a body: what `fetch` does.
      const method = current.method ?? 'GET'
      if (
        status === 303 ||
        (method === 'POST' && status !== 307 && status !== 308)
      ) {
        current = { headers: current.headers, method: 'GET' }
      }
    }

    return left(this.blocked(`more than ${MAX_REDIRECTS} redirects`))
  }

  /**
   * The request headers of a hop, in lowercase: all of them on the requested origin, only
   * `CROSS_ORIGIN_HEADERS` after a redirect to another one. Static and pure so the unit spec proves
   * the filter without a public target to redirect to.
   */
  static hopHeaders(
    headers: Readonly<Record<string, string>>,
    sameOrigin: boolean,
  ): Record<string, string> {
    const kept: Record<string, string> = {}
    for (const [name, value] of Object.entries(headers)) {
      const key = name.toLowerCase()
      if (!sameOrigin && !CROSS_ORIGIN_HEADERS.has(key)) continue
      kept[key] = value
    }

    return kept
  }

  /** Scheme, host, port and, unless private is allowed, every address the host resolves to. */
  private async approve(
    raw: string,
    options: OutboundOptions,
    allowPrivate: boolean,
    signal: AbortSignal,
  ): Promise<Either<OutboundError, ApprovedHop>> {
    const url = URL.parse(raw)
    if (!url) return left(this.blocked('invalid address'))

    const protocols = options.protocols ?? DEFAULT_PROTOCOLS
    const protocol = protocols.find((accepted) => accepted === url.protocol)
    if (!protocol) {
      return left(this.blocked(`scheme ${url.protocol} is not accepted`))
    }
    if (!url.hostname) return left(this.blocked('address without host'))

    const port = this.portOf(url, protocol)
    const ports =
      options.ports ??
      protocols.flatMap((accepted) => DEFAULT_PORTS.get(accepted) ?? [])
    if (!ports.includes(port)) {
      return left(this.blocked(`port ${port} is not accepted`))
    }

    if (allowPrivate) return right({ url, addresses: null })

    let addresses: LookupAddress[] | null
    try {
      addresses = await this.resolveWithin(this.hostOf(url), signal)
    } catch {
      return left(this.blocked(`${url.hostname} does not resolve`))
    }
    if (!addresses) {
      return left({
        code: 'OUTBOUND_TIMEOUT',
        timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      })
    }

    const refused = this.refusedAddress(addresses)
    if (refused) return left(this.blocked(`${url.hostname}: ${refused}`))

    return right({ url, addresses })
  }

  /**
   * Every address of the host, or `null` when the time cap runs out first: a slow resolver counts
   * against the same cap as the connection. `all: true` because a host with A and AAAA is refused
   * when ANY record is internal. The lookup itself keeps its libuv thread until it returns
   * (_doc-lib/nodejs.md#api/dns); only the wait is cut.
   */
  private async resolveWithin(
    host: string,
    signal: AbortSignal,
  ): Promise<LookupAddress[] | null> {
    if (signal.aborted) return null

    const settled = new AbortController()
    try {
      return await Promise.race([
        lookup(host, { all: true }),
        this.abortedOn(signal, settled.signal),
      ])
    } finally {
      // Removes the `abort` listener when the lookup wins.
      settled.abort()
    }
  }

  /** Resolves with `null` when `signal` aborts; `stop` removes the listener when the race is over. */
  private async abortedOn(
    signal: AbortSignal,
    stop: AbortSignal,
  ): Promise<null> {
    await once(signal, 'abort', { signal: stop })
    return null
  }

  /** The first internal or unknown address, or `null` when all of them are public. */
  private refusedAddress(
    addresses: ReadonlyArray<LookupAddress>,
  ): string | null {
    if (addresses.length === 0) return 'no address'

    for (const { address, family } of addresses) {
      const type = ADDRESS_TYPES.get(family)
      // A family other than 4 and 6 is a target this guard cannot classify, so it does not pass.
      if (!type) return `address family ${family}`
      if (PRIVATE_TARGETS.check(address, type)) {
        return `${address} is an internal address`
      }
    }

    return null
  }

  private send(
    hop: ApprovedHop,
    request: OutboundRequest,
    sameOrigin: boolean,
    signal: AbortSignal,
  ): Promise<Either<Error, IncomingMessage>> {
    const { url, addresses } = hop
    const body = request.body
    const headers: OutgoingHttpHeaders = {
      ...HttpOutboundService.hopHeaders(request.headers ?? {}, sameOrigin),
    }
    if (body !== undefined) headers['content-length'] = Buffer.byteLength(body)

    let send = httpRequest
    if (url.protocol === 'https:') send = httpsRequest
    let lookup: LookupFunction | undefined
    if (addresses) lookup = this.pinnedLookup(addresses)

    return new Promise((resolve) => {
      const outgoing = send({
        hostname: this.hostOf(url),
        port: url.port || undefined,
        path: `${url.pathname}${url.search}`,
        method: request.method ?? 'GET',
        headers,
        signal,
        lookup,
      })
      outgoing.once('response', (message) => resolve(right(message)))
      outgoing.once('error', (error) => resolve(left(error)))
      outgoing.end(body)
    })
  }

  /** The final response, with the body read up to the cap. */
  private async answer(
    url: URL,
    message: IncomingMessage,
    options: OutboundOptions,
    signal: AbortSignal,
    timeoutMs: number,
  ): Promise<Either<OutboundError, OutboundResponse>> {
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES
    // `content-length` is whatever the remote says, or nothing: the cap is counted on the bytes.
    const chunks: Uint8Array[] = []
    let total = 0

    try {
      for await (const chunk of message) {
        // The stream yields `any`; with no encoding set, Node hands over `Buffer`.
        const piece: unknown = chunk
        if (!(piece instanceof Uint8Array)) continue
        total += piece.byteLength
        if (total > maxBytes) {
          message.destroy()

          return left({ code: 'OUTBOUND_RESPONSE_TOO_LARGE', maxBytes })
        }
        chunks.push(piece)
      }
    } catch (error) {
      return left(this.failure(error, signal, timeoutMs))
    }

    return right({
      status: message.statusCode ?? 0,
      headers: this.flatHeaders(message.headers),
      body: Buffer.concat(chunks),
      url: url.href,
    })
  }

  /**
   * The socket `lookup` that only knows the approved addresses: without it the socket resolved the
   * name again, and a zero-TTL host answered public at check time and internal at connect time.
   * With `autoSelectFamily` (the default) the socket asks for `all`.
   */
  private pinnedLookup(
    addresses: ReadonlyArray<LookupAddress>,
  ): LookupFunction {
    return (_hostname, lookupOptions, callback): void => {
      const [first] = addresses
      if (lookupOptions.all === true) {
        callback(null, [...addresses])
        return
      }
      if (!first) {
        callback(new Error('no approved address'), '', 0)
        return
      }
      callback(null, first.address, first.family)
    }
  }

  private failure(
    error: unknown,
    signal: AbortSignal,
    timeoutMs: number,
  ): OutboundError {
    if (signal.aborted) return { code: 'OUTBOUND_TIMEOUT', timeoutMs }

    let reason = String(error)
    if (error instanceof Error) {
      // Decision by `code` and not by `message` (_doc-lib/nodejs.md#api/errors).
      reason = error.message
      if ('code' in error && typeof error.code === 'string') reason = error.code
    }

    return { code: 'OUTBOUND_UNAVAILABLE', reason }
  }

  private blocked(reason: string): OutboundError {
    return { code: 'OUTBOUND_TARGET_BLOCKED', reason }
  }

  private flatHeaders(headers: IncomingHttpHeaders): Record<string, string> {
    const flat: Record<string, string> = {}
    for (const [name, value] of Object.entries(headers)) {
      if (value === undefined) continue
      if (Array.isArray(value)) flat[name] = value.join(', ')
      else flat[name] = value
    }

    return flat
  }

  /** The effective port: `URL` leaves `port` empty on the default port of the scheme. */
  private portOf(url: URL, protocol: OutboundProtocol): number {
    if (url.port) return Number(url.port)

    return DEFAULT_PORTS.get(protocol) ?? 0
  }

  /** `URL` keeps an IPv6 between brackets (`[::1]`); the resolver and the socket do not. */
  private hostOf(url: URL): string {
    return url.hostname.replace(/^\[|\]$/g, '')
  }

  private originOf(raw: string): string | null {
    return URL.parse(raw)?.origin ?? null
  }
}
