import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import { HttpOutboundContract } from '#services/http-outbound/http-outbound.contract'
import { HttpOutboundFake } from '#services/http-outbound/http-outbound.fake'
import HttpOutboundService from '#services/http-outbound/http-outbound.service'

/**
 * The guard without network: the refusals happen before any socket opens, and an IP literal
 * resolves to itself (`dns.lookup` does not query a server for it). `localhost` resolves through
 * `/etc/hosts`. What needs a real server (redirect, size cap, timeout) is in the e2e spec.
 */
test.group('services > http-outbound (unit)', () => {
  test('when the contract is resolved, the container answers with HttpOutboundService', async ({
    assert,
  }) => {
    assert.instanceOf(
      await app.container.make(HttpOutboundContract),
      HttpOutboundService,
    )
  })

  test('when the scheme is not https, the URL is refused by default', async ({
    assert,
  }) => {
    const guard = await app.container.make(HttpOutboundService)

    for (const raw of [
      'http://8.8.8.8/',
      'file:///etc/passwd',
      'gopher://8.8.8.8/',
    ]) {
      const result = await guard.assertOutboundUrl(raw)
      assert.isTrue(result.isLeft(), raw)
      if (result.isLeft())
        assert.equal(result.value.code, 'OUTBOUND_TARGET_BLOCKED')
    }
  })

  test('when the address does not parse, it is refused', async ({ assert }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).assertOutboundUrl('not a url')

    assert.isTrue(result.isLeft())
  })

  test('when the port is outside the accepted ones, it is refused before resolving', async ({
    assert,
  }) => {
    const guard = await app.container.make(HttpOutboundService)

    assert.isTrue(
      (await guard.assertOutboundUrl('https://8.8.8.8:6379/')).isLeft(),
    )
    assert.isTrue(
      (
        await guard.assertOutboundUrl('https://8.8.8.8:8443/', {
          ports: [8443],
        })
      ).isRight(),
    )
  })

  test('when the target is an internal address, it is refused', async ({
    assert,
  }) => {
    const guard = await app.container.make(HttpOutboundService)
    const internal = [
      'https://127.0.0.1/',
      'https://10.1.2.3/',
      'https://172.16.0.1/',
      'https://192.168.0.10/',
      'https://169.254.169.254/latest/meta-data/',
      'https://100.64.0.1/',
      'https://0.0.0.0/',
      'https://[::1]/',
      'https://[::ffff:127.0.0.1]/',
      'https://[fd00::1]/',
      'https://[fe80::1]/',
      'https://[2002:7f00:1::]/',
      'https://[::127.0.0.1]/',
      'https://[::ffff:0:7f00:1]/',
      'https://[64:ff9b:1::7f00:1]/',
      'https://[fec0::1]/',
      'https://localhost/',
    ]

    for (const raw of internal) {
      const result = await guard.assertOutboundUrl(raw)
      assert.isTrue(result.isLeft(), raw)
      if (result.isLeft()) {
        assert.equal(result.value.code, 'OUTBOUND_TARGET_BLOCKED', raw)
      }
    }
  })

  test('when the target is public, the parsed URL comes back', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).assertOutboundUrl('https://8.8.8.8/path?q=1')

    assert.isTrue(result.isRight())
    if (result.isRight())
      assert.equal(result.value.href, 'https://8.8.8.8/path?q=1')
  })

  test('when private is allowed, the internal target passes', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).assertOutboundUrl('https://127.0.0.1/', { allowPrivate: true })

    assert.isTrue(result.isRight())
  })

  test('when the request goes to an internal address, it is refused without connecting', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request('https://169.254.169.254/latest/meta-data/')

    assert.isTrue(result.isLeft())
    if (result.isLeft())
      assert.equal(result.value.code, 'OUTBOUND_TARGET_BLOCKED')
  })

  test('when the hop changes origin, only the allowlisted headers go along', ({
    assert,
  }) => {
    const headers = {
      Accept: 'application/json',
      'User-Agent': 'kit',
      Authorization: 'Bearer secret',
      Cookie: 'session=1',
      'X-Api-Key': 'secret',
    }

    assert.deepEqual(HttpOutboundService.hopHeaders(headers, false), {
      accept: 'application/json',
      'user-agent': 'kit',
    })
    assert.deepEqual(
      Object.keys(HttpOutboundService.hopHeaders(headers, true)),
      ['accept', 'user-agent', 'authorization', 'cookie', 'x-api-key'],
    )
  })

  test('the fake answers what was programmed and refuses what was not', async ({
    assert,
  }) => {
    const fake = new HttpOutboundFake()
    fake.respond('https://example.com/hook', { status: 204 })

    const answered = await fake.request('https://example.com/hook', {
      method: 'POST',
    })
    const missing = await fake.request('https://example.com/other')

    assert.isTrue(answered.isRight())
    if (answered.isRight()) assert.equal(answered.value.status, 204)
    assert.isTrue(missing.isLeft())
    assert.deepEqual(
      fake.calls.map((call) => call.url),
      ['https://example.com/hook', 'https://example.com/other'],
    )
  })
})
