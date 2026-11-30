import { createHash } from 'node:crypto'

import { Logger } from '@adonisjs/core/logger'
import encryption from '@adonisjs/core/services/encryption'
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'

import loggerConfig from '#config/logger'
import SecurityEvent, { type SecurityEventOrigin } from '#core/security-event'

/**
 * The line of a security event as the configured logger writes it: through Pino and the redaction
 * of `config/logger.ts`, as `log-redact.unit.spec.ts` reads it, so a line that only looks right in
 * the object passed to `warn` does not pass here.
 */
class EventLine {
  static readonly lines: Array<string> = []

  static logger(): Logger {
    return new Logger({
      enabled: true,
      name: 'security-event-spec',
      level: 'info',
      redact: loggerConfig.loggers.app.redact,
      destination: {
        write: (line: string) => {
          EventLine.lines.push(line)
        },
      },
    })
  }

  /** The parsed JSON of the last line written. */
  static last(): Record<string, unknown> {
    const line = EventLine.lines.at(-1) ?? '{}'
    const parsed: unknown = JSON.parse(line)
    if (typeof parsed !== 'object' || parsed === null) return {}

    return Object.fromEntries(Object.entries(parsed))
  }
}

const ORIGIN: SecurityEventOrigin = {
  requestId: 'req-1',
  actorId: 'user-1',
  tenantId: null,
  method: 'POST',
  route: '/authentication/sign-in',
  sourceHash: SecurityEvent.digest('203.0.113.7'),
}

test.group('core > security event (unit)', (group) => {
  group.each.setup(() => {
    EventLine.lines.length = 0
  })

  test('writes one warn line tagged [security > <event>] with the request, actor and route', ({
    assert,
  }) => {
    SecurityEvent.write(
      EventLine.logger(),
      ORIGIN,
      SecurityEvent.EVENTS.ACCESS_DENIED,
      { code: 'ACCESS_DENIED' },
    )
    const line = EventLine.last()

    assert.lengthOf(EventLine.lines, 1)
    assert.equal(line.level, 40)
    assert.equal(line.msg, '[security > access_denied]')
    assert.equal(line.event, 'access_denied')
    assert.equal(line.requestId, 'req-1')
    assert.equal(line.actorId, 'user-1')
    assert.equal(line.route, '/authentication/sign-in')
    assert.equal(line.code, 'ACCESS_DENIED')
  })

  test('a sensitive detail key is redacted, whatever the caller passed', ({
    assert,
  }) => {
    SecurityEvent.write(
      EventLine.logger(),
      ORIGIN,
      SecurityEvent.EVENTS.SIGN_IN_REFUSED,
      {
        email: 'ana@exemplo.com.br',
        password: 'segredo-123',
        refreshToken: 'oat_abc',
        reason: 'wrong_password',
      },
    )
    const text = EventLine.lines.join('')

    assert.notInclude(text, 'ana@exemplo.com.br')
    assert.notInclude(text, 'segredo-123')
    assert.notInclude(text, 'oat_abc')
    assert.equal(EventLine.last().reason, 'wrong_password')
  })

  test('a detail cannot overwrite the event or the origin of the line', ({
    assert,
  }) => {
    SecurityEvent.write(
      EventLine.logger(),
      ORIGIN,
      SecurityEvent.EVENTS.RATE_LIMITED,
      { event: 'nothing', actorId: 'forged' },
    )

    assert.equal(EventLine.last().event, 'rate_limited')
    assert.equal(EventLine.last().actorId, 'user-1')
  })

  test('the address and the login go as a keyed pseudonym, never in clear', ({
    assert,
  }) => {
    const login = SecurityEvent.digest('ana@exemplo.com.br')

    assert.lengthOf(login, SecurityEvent.HASH_LENGTH)
    assert.match(login, /^[\w-]+$/)
    assert.equal(login, SecurityEvent.digest('ana@exemplo.com.br'))
    assert.notEqual(login, SecurityEvent.digest('bia@exemplo.com.br'))
  })

  test('the pseudonym is not the bare sha256, so a guessed address does not rebuild it', ({
    assert,
  }) => {
    const address = '203.0.113.7'
    const pseudonym = SecurityEvent.digest(address)
    const bare = createHash('sha256').update(address).digest()

    assert.notEqual(
      pseudonym,
      bare.toString('hex').slice(0, SecurityEvent.HASH_LENGTH),
    )
    assert.notEqual(
      pseudonym,
      bare.toString('base64url').slice(0, SecurityEvent.HASH_LENGTH),
    )
    assert.equal(
      pseudonym,
      encryption
        .blindIndex(address, SecurityEvent.PSEUDONYM_PURPOSE)
        .slice(0, SecurityEvent.HASH_LENGTH),
    )
  })

  test('a login passed under its own name is redacted; the pseudonym key is kept', ({
    assert,
  }) => {
    SecurityEvent.write(
      EventLine.logger(),
      ORIGIN,
      SecurityEvent.EVENTS.SIGN_IN_REFUSED,
      {
        login: 'ana@exemplo.com.br',
        remoteAddr: '203.0.113.7',
        subjectHash: SecurityEvent.digest('ana@exemplo.com.br'),
      },
    )
    const line = EventLine.lines.at(-1) ?? ''

    assert.notInclude(line, 'ana@exemplo.com.br')
    assert.notInclude(line, '203.0.113.7')
    assert.equal(
      EventLine.last().subjectHash,
      SecurityEvent.digest('ana@exemplo.com.br'),
    )
  })

  test('text from the request loses its control characters and is cut', ({
    assert,
  }) => {
    const forged = SecurityEvent.text(
      `https://evil.example\n[security > ok]\u001b[2J${'a'.repeat(500)}`,
    )

    assert.notInclude(forged ?? '', '\n')
    assert.notInclude(forged ?? '', '\u001b')
    assert.lengthOf(forged ?? '', SecurityEvent.TEXT_LIMIT)
    assert.isNull(SecurityEvent.text(undefined))
    assert.isNull(SecurityEvent.text(''))
  })

  test('text from the request loses its bidirectional controls, each one a ?', ({
    assert,
  }) => {
    const controls = [
      '\u061c',
      '\u200e',
      '\u200f',
      '\u202a',
      '\u202b',
      '\u202c',
      '\u202d',
      '\u202e',
      '\u2066',
      '\u2067',
      '\u2068',
      '\u2069',
    ]

    for (const control of controls) {
      assert.equal(
        SecurityEvent.text(`https://a${control}b.example`),
        'https://a?b.example',
        `U+${control.codePointAt(0)?.toString(16)}`,
      )
    }
    assert.equal(
      SecurityEvent.text('https://café.example'),
      'https://café.example',
    )
  })

  test('the origin of a request has its id, method, route and the hashed source, not the address', async ({
    assert,
  }) => {
    const context = await testUtils.createHttpContext()
    // The test request has no socket address; the address is what the proxy chain resolved.
    context.request.ip = () => '203.0.113.7'
    const origin = SecurityEvent.originOf(context)

    assert.equal(origin.method, context.request.method())
    assert.isNull(origin.actorId)
    assert.isNull(origin.tenantId)
    assert.notInclude(JSON.stringify(origin), '203.0.113.7')
    assert.equal(origin.sourceHash, SecurityEvent.digest('203.0.113.7'))
  })

  test('without an address, the source is null and nothing throws', async ({
    assert,
  }) => {
    const context = await testUtils.createHttpContext()

    assert.isNull(SecurityEvent.originOf(context).sourceHash)
  })

  test('outside a request, recordCurrent writes nothing and does not throw', ({
    assert,
  }) => {
    assert.doesNotThrow(() =>
      SecurityEvent.recordCurrent(SecurityEvent.EVENTS.REFRESH_REUSED, {
        userId: 'user-1',
      }),
    )
  })
})
