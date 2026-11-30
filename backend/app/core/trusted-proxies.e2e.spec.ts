import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'

import { z } from '@maiyu/shared'

import { http } from '#config/app'
import { resetDatabase } from '#tests/http-fixtures'

/**
 * `TRUSTED_PROXIES` end to end: behind which peer `X-Forwarded-For` holds (`trusted-proxies.ts`).
 * The client IP is the key of the per-IP limits, so the sign-in counter in `rate_limits`
 * (`signIn_ip_<ip>`, `start/limiter.base.ts`) shows what `request.ip()` returned. The test client
 * connects from `127.0.0.1`, the `loopback` that an absent `TRUSTED_PROXIES` trusts. From adacaibs
 * `trust-proxy.e2e.spec.ts`; the parser has its own unit spec.
 */
const FORWARDED = '203.0.113.9'
const SOCKET = '127.0.0.1'

const Keys = z.array(z.object({ key: z.string() }))

async function signInKeys(): Promise<Array<string>> {
  const rows: unknown = await db.from('rate_limits').select('key')

  return Keys.parse(rows)
    .map(({ key }) => key)
    .filter((key) => key.includes('signIn_ip_'))
}

test.group('core > trusted proxies (e2e)', (group) => {
  group.each.setup(() => resetDatabase())

  test('behind a trusted proxy, the limit counts the X-Forwarded-For IP', async ({
    client,
    assert,
  }) => {
    await client
      .post('/authentication/sign-in')
      .header('x-forwarded-for', FORWARDED)
      .json({ login: 'who@example.org', password: 'does-not-matter' })

    assert.deepEqual(
      (await signInKeys()).map((key) => key.slice(key.indexOf('signIn_'))),
      [`signIn_ip_${FORWARDED}`],
    )
  })

  test('from an untrusted peer, X-Forwarded-For is ignored and the socket IP counts', async ({
    client,
    assert,
    cleanup,
  }) => {
    // The server reads `trustProxy` from this same config object: a list without the peer that
    // connected is a client talking straight to the API and writing the header itself.
    const configured = http.trustProxy
    http.trustProxy = (address: string) => address.startsWith('10.')
    cleanup(() => {
      http.trustProxy = configured
    })

    await client
      .post('/authentication/sign-in')
      .header('x-forwarded-for', FORWARDED)
      .json({ login: 'who@example.org', password: 'does-not-matter' })

    assert.deepEqual(
      (await signInKeys()).map((key) => key.slice(key.indexOf('signIn_'))),
      [`signIn_ip_${SOCKET}`],
    )
  })
})
