import { once } from 'node:events'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import type { OutboundOptions } from '#services/http-outbound/http-outbound.contract'
import HttpOutboundService from '#services/http-outbound/http-outbound.service'

/**
 * The guard against a real HTTP server on loopback: redirect, size cap, timeout and the hop that
 * changes origin. Loopback is internal, so the requested origin is allowed to be private; the
 * point is what happens when a hop leaves it (`localhost` and `127.0.0.1` are two origins).
 */
test.group('services > http-outbound (e2e)', (group) => {
  let server: Server
  let port = 0
  let lastRequest: { method: string; apiKey?: string | string[] } | null = null

  group.setup(async () => {
    // What each path answers: a body, or a redirect to `location`.
    const routes = new Map<
      string,
      {
        body?: string
        status?: number
        location?: () => string
        delayMs?: number
      }
    >([
      ['/ok', { body: 'hello' }],
      ['/same', { status: 302, location: () => '/ok' }],
      ['/see-other', { status: 303, location: () => '/ok' }],
      ['/loop', { status: 302, location: () => '/loop' }],
      [
        '/elsewhere',
        { status: 302, location: () => `http://localhost:${port}/ok` },
      ],
      ['/big', { body: 'x'.repeat(2048) }],
      ['/slow', { body: 'late', delayMs: 500 }],
    ])

    server = createServer((incoming, outgoing) => {
      lastRequest = {
        method: incoming.method ?? '',
        apiKey: incoming.headers['x-api-key'],
      }
      const route = routes.get(incoming.url ?? '/')

      if (!route) {
        outgoing.writeHead(404).end()
        return
      }
      if (route.location) {
        outgoing
          .writeHead(route.status ?? 302, { location: route.location() })
          .end()
        return
      }
      setTimeout(() => outgoing.end(route.body), route.delayMs ?? 0)
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address: AddressInfo | string | null = server.address()
    if (address && typeof address !== 'string') port = address.port

    return () => new Promise<void>((resolve) => server.close(() => resolve()))
  })

  const local = (): OutboundOptions => ({
    protocols: ['http:'],
    ports: [port],
    allowPrivate: true,
  })
  const url = (path: string): string => `http://127.0.0.1:${port}${path}`

  test('when the target answers, the status and the body come back', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request(url('/ok'), {}, local())

    assert.isTrue(result.isRight())
    if (!result.isRight()) return
    assert.equal(result.value.status, 200)
    assert.equal(new TextDecoder().decode(result.value.body), 'hello')
  })

  test('when the redirect stays on the origin, it is followed and the final URL comes back', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request(url('/same'), {}, local())

    assert.isTrue(result.isRight())
    if (result.isRight()) assert.equal(result.value.url, url('/ok'))
  })

  test('when a 303 answers a POST, the next hop is a GET', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request(url('/see-other'), { method: 'POST', body: '{}' }, local())

    assert.isTrue(result.isRight())
    assert.equal(lastRequest?.method, 'GET')
  })

  test('when the redirect stays on the origin, the request headers go along', async ({
    assert,
  }) => {
    await (
      await app.container.make(HttpOutboundService)
    ).request(url('/same'), { headers: { 'X-Api-Key': 'secret' } }, local())

    assert.equal(lastRequest?.apiKey, 'secret')
  })

  test('when the redirect goes to another origin, private is no longer allowed', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request(
      url('/elsewhere'),
      { headers: { Authorization: 'Bearer secret' } },
      local(),
    )

    assert.isTrue(result.isLeft())
    if (result.isLeft())
      assert.equal(result.value.code, 'OUTBOUND_TARGET_BLOCKED')
  })

  test('when the redirects do not end, the call stops at the cap', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request(url('/loop'), {}, local())

    assert.isTrue(result.isLeft())
    if (result.isLeft())
      assert.equal(result.value.code, 'OUTBOUND_TARGET_BLOCKED')
  })

  test('when the body passes the cap, the read stops', async ({ assert }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request(
      url('/big'),
      {},
      {
        ...local(),
        maxBytes: 1024,
      },
    )

    assert.isTrue(result.isLeft())
    if (result.isLeft()) {
      assert.equal(result.value.code, 'OUTBOUND_RESPONSE_TOO_LARGE')
    }
  })

  test('when the target is slower than the cap, the call times out', async ({
    assert,
  }) => {
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request(
      url('/slow'),
      {},
      {
        ...local(),
        timeoutMs: 100,
      },
    )

    assert.isTrue(result.isLeft())
    if (result.isLeft()) assert.equal(result.value.code, 'OUTBOUND_TIMEOUT')
  })

  test('when private is not allowed, loopback is refused without connecting', async ({
    assert,
  }) => {
    lastRequest = null
    const result = await (
      await app.container.make(HttpOutboundService)
    ).request(
      url('/ok'),
      {},
      {
        protocols: ['http:'],
        ports: [port],
      },
    )

    assert.isTrue(result.isLeft())
    assert.isNull(lastRequest)
  })
})
