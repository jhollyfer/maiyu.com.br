import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

import { left, right, type Either } from '@maiyu/shared'

/** Why an inbound webhook was refused. The route answers `401` to all of them, with nothing read. */
export type WebhookSignatureFailure =
  /** No secret configured: an empty secret would accept anyone. */
  | 'WEBHOOK_SECRET_MISSING'
  /** The header (signature, token or timestamp) did not come. */
  | 'WEBHOOK_SIGNATURE_MISSING'
  /** The timestamp is not a whole number of seconds. */
  | 'WEBHOOK_SIGNATURE_MALFORMED'
  /** The timestamp is outside the tolerance window: a replay, or a clock far off. */
  | 'WEBHOOK_SIGNATURE_STALE'
  /** Signature or token differ from the expected one. */
  | 'WEBHOOK_SIGNATURE_MISMATCH'

/** What the HMAC mode checks: the raw body, as the provider signed it, and the secret. */
export type WebhookHmacInput = {
  /**
   * The body exactly as it arrived, before any parse: `request.raw()` (the bodyparser keeps it for
   * JSON and form; _doc-lib/adonisjs.md#guides/basics/body-parser,
   * https://docs.adonisjs.com/guides/basics/body-parser, "Raw parser for custom content types").
   * Re-serializing the parsed body changes spaces and key order, and the signature no longer matches.
   */
  readonly rawBody: string | null
  /** The signature header as it came, with or without `prefix`. */
  readonly signature: string | undefined
  readonly secret: string
  /** Text before the digest in the header (`sha256=`); empty when the provider sends only the digest. */
  readonly prefix?: string
  /** How the provider encodes the digest. */
  readonly encoding?: 'hex' | 'base64'
  /**
   * The replay window: the timestamp header (Unix seconds) and the current instant, from the
   * `ClockContract`. With it, the signed content is `<timestamp>.<rawBody>` (the Stripe scheme) and
   * a timestamp outside `toleranceSeconds` is refused before the HMAC. Without it, only the body is
   * signed: use it only when the provider sends no timestamp, and keep the event inbox (`backend.md`
   * §4.11), which is then the only guard against a replay.
   */
  readonly timestamp?: {
    readonly value: string | undefined
    readonly nowMillis: number
    readonly toleranceSeconds?: number
  }
}

/**
 * The check of an inbound webhook, before any database read (`backend.md` §4.11): HMAC SHA-256 of
 * the raw body with the shared secret and a time window against replay, or the static token some
 * providers send back in a header (Asaas). Every comparison is in constant time over SHA-256
 * digests (`timingSafeEqual`), so neither the content nor the length of the expected value leaks
 * through timing (_doc-lib/nodejs.md#api/crypto, https://nodejs.org/docs/latest-v24.x/api/crypto.html,
 * `crypto.timingSafeEqual`: both buffers must have the same length).
 *
 * The provider adapter calls it with its own header names and scheme; the controller refuses with
 * `401` on `left`, before reading or validating the body.
 */
export class WebhookSignature {
  /** Five minutes, the window Stripe documents and most providers copy. */
  static readonly DEFAULT_TOLERANCE_SECONDS = 300

  /** The static token mode: the header must carry exactly the configured secret. */
  static token(
    given: string | undefined,
    secret: string,
  ): Either<WebhookSignatureFailure, true> {
    if (secret === '') return left('WEBHOOK_SECRET_MISSING')
    if (given === undefined || given === '')
      return left('WEBHOOK_SIGNATURE_MISSING')
    if (!WebhookSignature.same(given, secret))
      return left('WEBHOOK_SIGNATURE_MISMATCH')

    return right(true)
  }

  /** The HMAC SHA-256 mode over the raw body, with the replay window when there is a timestamp. */
  static hmac(input: WebhookHmacInput): Either<WebhookSignatureFailure, true> {
    if (input.secret === '') return left('WEBHOOK_SECRET_MISSING')
    if (
      input.signature === undefined ||
      input.signature === '' ||
      input.rawBody === null
    )
      return left('WEBHOOK_SIGNATURE_MISSING')

    let content = input.rawBody
    if (input.timestamp) {
      const window = WebhookSignature.withinWindow(input.timestamp)
      if (window.isLeft()) return left(window.value)
      content = `${window.value}.${input.rawBody}`
    }

    const expected = WebhookSignature.sign(content, input.secret, input)
    if (!WebhookSignature.same(input.signature, expected))
      return left('WEBHOOK_SIGNATURE_MISMATCH')

    return right(true)
  }

  /**
   * The header value a provider would send for `content`: the inverse of `hmac`, for the spec and
   * for a project that also sends signed webhooks.
   */
  static sign(
    content: string,
    secret: string,
    options: Pick<WebhookHmacInput, 'prefix' | 'encoding'> = {},
  ): string {
    const digest = createHmac('sha256', secret)
      .update(content, 'utf8')
      .digest(options.encoding ?? 'hex')

    return `${options.prefix ?? ''}${digest}`
  }

  private static withinWindow(
    timestamp: NonNullable<WebhookHmacInput['timestamp']>,
  ): Either<WebhookSignatureFailure, string> {
    const value = timestamp.value
    if (value === undefined || value === '')
      return left('WEBHOOK_SIGNATURE_MISSING')
    if (!/^\d{1,12}$/.test(value)) return left('WEBHOOK_SIGNATURE_MALFORMED')

    const tolerance =
      timestamp.toleranceSeconds ?? WebhookSignature.DEFAULT_TOLERANCE_SECONDS
    const skew = Math.abs(timestamp.nowMillis / 1000 - Number(value))
    if (skew > tolerance) return left('WEBHOOK_SIGNATURE_STALE')

    return right(value)
  }

  /** Constant time over the digests: equal length always, so the length does not leak either. */
  private static same(given: string, expected: string): boolean {
    return timingSafeEqual(
      WebhookSignature.digest(given),
      WebhookSignature.digest(expected),
    )
  }

  private static digest(value: string): Buffer {
    return createHash('sha256').update(value, 'utf8').digest()
  }
}
