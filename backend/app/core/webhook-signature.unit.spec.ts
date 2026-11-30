import { createHmac } from 'node:crypto'

import { test } from '@japa/runner'

import { WebhookSignature } from '#core/webhook-signature'

const SECRET = 'whsec-with-enough-entropy-0123456789'
const BODY = '{"id":"evt_1","event":"PAYMENT_RECEIVED","amount":1990}'
const NOW = Date.UTC(2026, 10, 28, 12, 0, 0)
const NOW_SECONDS = String(NOW / 1000)

test.group('core > webhook-signature (unit): token', () => {
  test('accepts exactly the configured token', ({ assert }) => {
    assert.isTrue(WebhookSignature.token(SECRET, SECRET).isRight())
  })

  test('refuses a different token, one of another length and an absent one', ({
    assert,
  }) => {
    assert.equal(
      WebhookSignature.token(`${SECRET}x`, SECRET).value,
      'WEBHOOK_SIGNATURE_MISMATCH',
    )
    assert.equal(
      WebhookSignature.token(SECRET.slice(1), SECRET).value,
      'WEBHOOK_SIGNATURE_MISMATCH',
    )
    assert.equal(
      WebhookSignature.token(undefined, SECRET).value,
      'WEBHOOK_SIGNATURE_MISSING',
    )
    assert.equal(
      WebhookSignature.token('', SECRET).value,
      'WEBHOOK_SIGNATURE_MISSING',
    )
  })

  test('an empty configured secret refuses everything, even an empty header', ({
    assert,
  }) => {
    assert.equal(WebhookSignature.token('', '').value, 'WEBHOOK_SECRET_MISSING')
    assert.equal(
      WebhookSignature.token('anything', '').value,
      'WEBHOOK_SECRET_MISSING',
    )
  })
})

test.group('core > webhook-signature (unit): hmac', () => {
  test('signs like the HMAC SHA-256 of the body a provider computes', ({
    assert,
  }) => {
    const reference = createHmac('sha256', SECRET).update(BODY).digest('hex')

    assert.equal(WebhookSignature.sign(BODY, SECRET), reference)
    assert.equal(
      WebhookSignature.sign(BODY, SECRET, { prefix: 'sha256=' }),
      `sha256=${reference}`,
    )
    assert.equal(
      WebhookSignature.sign(BODY, SECRET, { encoding: 'base64' }),
      createHmac('sha256', SECRET).update(BODY).digest('base64'),
    )
  })

  test('accepts the signature of the raw body, with prefix and in base64', ({
    assert,
  }) => {
    assert.isTrue(
      WebhookSignature.hmac({
        rawBody: BODY,
        signature: WebhookSignature.sign(BODY, SECRET),
        secret: SECRET,
      }).isRight(),
    )
    assert.isTrue(
      WebhookSignature.hmac({
        rawBody: BODY,
        signature: WebhookSignature.sign(BODY, SECRET, {
          prefix: 'sha256=',
          encoding: 'base64',
        }),
        secret: SECRET,
        prefix: 'sha256=',
        encoding: 'base64',
      }).isRight(),
    )
  })

  test('a body changed by one byte, or re-serialized, no longer matches', ({
    assert,
  }) => {
    const signature = WebhookSignature.sign(BODY, SECRET)
    const reserialized = JSON.stringify(JSON.parse(BODY), null, 2)

    for (const rawBody of [BODY.replace('1990', '1991'), reserialized]) {
      assert.equal(
        WebhookSignature.hmac({ rawBody, signature, secret: SECRET }).value,
        'WEBHOOK_SIGNATURE_MISMATCH',
      )
    }
  })

  test('another secret, a missing header or a missing body is refused', ({
    assert,
  }) => {
    const signature = WebhookSignature.sign(BODY, SECRET)

    assert.equal(
      WebhookSignature.hmac({ rawBody: BODY, signature, secret: 'other' })
        .value,
      'WEBHOOK_SIGNATURE_MISMATCH',
    )
    assert.equal(
      WebhookSignature.hmac({
        rawBody: BODY,
        signature: undefined,
        secret: SECRET,
      }).value,
      'WEBHOOK_SIGNATURE_MISSING',
    )
    assert.equal(
      WebhookSignature.hmac({ rawBody: null, signature, secret: SECRET }).value,
      'WEBHOOK_SIGNATURE_MISSING',
    )
    assert.equal(
      WebhookSignature.hmac({ rawBody: BODY, signature, secret: '' }).value,
      'WEBHOOK_SECRET_MISSING',
    )
  })

  test('with a timestamp, it signs `<timestamp>.<body>` and accepts inside the window', ({
    assert,
  }) => {
    const signature = WebhookSignature.sign(`${NOW_SECONDS}.${BODY}`, SECRET)

    assert.isTrue(
      WebhookSignature.hmac({
        rawBody: BODY,
        signature,
        secret: SECRET,
        timestamp: { value: NOW_SECONDS, nowMillis: NOW + 299_000 },
      }).isRight(),
    )
    // The body-only signature does not pass when the scheme binds the timestamp.
    assert.equal(
      WebhookSignature.hmac({
        rawBody: BODY,
        signature: WebhookSignature.sign(BODY, SECRET),
        secret: SECRET,
        timestamp: { value: NOW_SECONDS, nowMillis: NOW },
      }).value,
      'WEBHOOK_SIGNATURE_MISMATCH',
    )
  })

  test('a replay outside the window is stale before the HMAC is even computed', ({
    assert,
  }) => {
    const signature = WebhookSignature.sign(`${NOW_SECONDS}.${BODY}`, SECRET)

    for (const nowMillis of [NOW + 301_000, NOW - 301_000]) {
      assert.equal(
        WebhookSignature.hmac({
          rawBody: BODY,
          signature,
          secret: SECRET,
          timestamp: { value: NOW_SECONDS, nowMillis },
        }).value,
        'WEBHOOK_SIGNATURE_STALE',
      )
    }
    assert.isTrue(
      WebhookSignature.hmac({
        rawBody: BODY,
        signature,
        secret: SECRET,
        timestamp: {
          value: NOW_SECONDS,
          nowMillis: NOW + 600_000,
          toleranceSeconds: 900,
        },
      }).isRight(),
    )
  })

  test('a timestamp absent or not in whole seconds is refused', ({
    assert,
  }) => {
    const signature = WebhookSignature.sign(`${NOW_SECONDS}.${BODY}`, SECRET)
    const check = (value: string | undefined) =>
      WebhookSignature.hmac({
        rawBody: BODY,
        signature,
        secret: SECRET,
        timestamp: { value, nowMillis: NOW },
      }).value

    assert.equal(check(undefined), 'WEBHOOK_SIGNATURE_MISSING')
    assert.equal(check('1.5'), 'WEBHOOK_SIGNATURE_MALFORMED')
    assert.equal(check('-1'), 'WEBHOOK_SIGNATURE_MALFORMED')
    assert.equal(check('soon'), 'WEBHOOK_SIGNATURE_MALFORMED')
  })
})
