import { test } from '@japa/runner'

import env from '#start/env'
import { SecretLeak } from '#tests/secret-leak-fixtures'

/**
 * The value-side net of the leak specs: each shape is caught under any key, the legitimate values
 * of a response are not, and a long hostile string costs linear time (lowcodejs
 * `hooks/secret-leak/secret-leak.unit.spec.ts`, "cost").
 */
const SHAPED: Readonly<Record<string, string>> = {
  'argon2 hash':
    '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHRzb21lc2FsdA$aGFzaGhhc2hoYXNoaGFzaGhhc2g',
  'bcrypt hash': `$2b$10$${'a'.repeat(53)}`,
  'scrypt hash': '$scrypt$n=16384,r=8,p=1$abc',
  'opaque access token': 'oat_MTIz.Y2xpZW50LXRva2VuLXZhbHVlLWxvbmc',
  JWT: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV',
  'bearer token': 'Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123',
  'URL with a credential':
    'connect ECONNREFUSED postgres://app:s3nha@db.internal:5432/app',
  'private key': '-----BEGIN PRIVATE KEY-----\nMIIE...',
}

test.group('secret leak fixtures (unit)', () => {
  test('each secret shape is found, with its kind and path, under any key', ({
    assert,
  }) => {
    for (const [reason, value] of Object.entries(SHAPED)) {
      assert.deepEqual(
        SecretLeak.findings({ error: { detail: [value] } }),
        [{ path: '$.error.detail[0]', reason }],
        reason,
      )
    }
  })

  test('the legitimate values of a response are not secrets', ({ assert }) => {
    const response = {
      id: '01J9Z8Y7X6W5V4T3S2R1Q0P9N8',
      uuid: '4f9c2b7e-1d3a-4c5b-9e8f-7a6b5c4d3e2f',
      slug: 'sk-tabela-de-precos-2026',
      url: 'https://bucket.s3.amazonaws.com/x?X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20261128&X-Amz-Signature=9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      database: 'postgres://db.internal:5432/app',
      message: 'Credenciais inválidas',
    }

    assert.deepEqual(SecretLeak.findings(response), [])
  })

  test('a known secret is found by equality, inside a longer text; a short one is ignored', ({
    assert,
  }) => {
    const literal = 'valor-secreto-do-servidor-123'

    assert.deepEqual(
      SecretLeak.findings({ message: `chave ${literal} recusada` }, [literal]),
      [{ path: '$.message', reason: 'a secret the server holds' }],
    )
    assert.deepEqual(
      SecretLeak.findings({ message: 'curta demais aqui' }, ['curta']),
      [],
    )
  })

  test('the server secrets of the test environment include the APP_KEY', ({
    assert,
  }) => {
    const key = env.get('APP_KEY').release()

    assert.include(SecretLeak.serverSecrets(), key)
  })

  test('a long run of -eyJ without a dot, and a scheme without credential, cost linear time', ({
    assert,
  }) => {
    const started = performance.now()

    assert.isNull(SecretLeak.match('-eyJ'.repeat(50_000), []))
    assert.isNull(
      SecretLeak.match(`postgres://${'a'.repeat(5_000)}`.repeat(50), []),
    )
    assert.isBelow(performance.now() - started, 1_000)
  })
})
