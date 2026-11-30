import {
  createServer,
  IncomingMessage,
  request as httpRequest,
} from 'node:http'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { Socket } from 'node:net'

import { RequestFactory } from '@adonisjs/core/factories/http'
import { test } from '@japa/runner'

import { RequestId } from '#core/request-id'
import { TrustedProxies } from '#core/trusted-proxies'

const UUID = '6f1c2b8e-3d4a-4b5c-9e7f-0a1b2c3d4e5f'
const LOOPBACK = TrustedProxies.compile('loopback')
const NOBODY = TrustedProxies.compile('10.255.255.0/24')

/** A raw request with only the header under test, as the Node parser hands it over. */
class RawRequest {
  static with(value: string | undefined): IncomingMessage {
    const raw = new IncomingMessage(new Socket())
    if (value !== undefined) raw.headers[RequestId.HEADER] = value
    return raw
  }
}

/** A loopback server behind `RequestId.guard` that answers with the id it saw. */
class EchoServer {
  static async idSeenFor(
    header: string,
    trust: (address: string, distance: number) => boolean,
  ): Promise<string> {
    const server = await EchoServer.listen(trust)
    const { port } = EchoServer.address(server)

    try {
      return await new Promise<string>((resolve, reject) => {
        const outgoing = httpRequest(
          { host: '127.0.0.1', port, headers: { 'x-request-id': header } },
          (response) => {
            const chunks: Array<Buffer> = []
            response.on('data', (chunk: Buffer) => chunks.push(chunk))
            response.on('end', () =>
              resolve(Buffer.concat(chunks).toString('utf8')),
            )
          },
        )
        outgoing.on('error', reject)
        outgoing.end()
      })
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
  }

  private static listen(
    trust: (address: string, distance: number) => boolean,
  ): Promise<Server> {
    const handler = RequestId.guard((request, response) => {
      response.end(String(request.headers[RequestId.HEADER] ?? ''))
    }, trust)

    return new Promise((resolve) => {
      const server = createServer(handler)
      server.listen(0, '127.0.0.1', () => resolve(server))
    })
  }

  private static address(server: Server): AddressInfo {
    const address = server.address()
    if (address === null || typeof address === 'string') {
      throw new Error('the echo server has no TCP address')
    }
    return address
  }
}

test.group('core > request id (unit)', () => {
  test('a UUID from a trusted proxy stands', ({ assert }) => {
    assert.isTrue(RequestId.accepts(UUID, '127.0.0.1', LOOPBACK))
  })

  test('a well-formed id from a peer outside trustProxy does not stand', ({
    assert,
  }) => {
    assert.isFalse(RequestId.accepts(UUID, '127.0.0.1', NOBODY))
    assert.isFalse(RequestId.accepts(UUID, undefined, LOOPBACK))
  })

  test('65 characters, CRLF, unicode or a repeated header do not stand', ({
    assert,
  }) => {
    assert.isTrue(RequestId.accepts('a'.repeat(64), '127.0.0.1', LOOPBACK))
    assert.isFalse(RequestId.accepts('a'.repeat(65), '127.0.0.1', LOOPBACK))
    assert.isFalse(
      RequestId.accepts('abc\r\n{"level":60}', '127.0.0.1', LOOPBACK),
    )
    assert.isFalse(RequestId.accepts('pedido-ação', '127.0.0.1', LOOPBACK))
    assert.isFalse(RequestId.accepts('abc‮def', '127.0.0.1', LOOPBACK))
    assert.isFalse(RequestId.accepts([UUID, UUID], '127.0.0.1', LOOPBACK))
    assert.isFalse(RequestId.accepts('', '127.0.0.1', LOOPBACK))
  })

  test('sanitize drops the refused header and Adonis generates the id', ({
    assert,
  }) => {
    const raw = RawRequest.with('x'.repeat(200))
    RequestId.sanitize(raw, LOOPBACK)

    assert.isUndefined(raw.headers[RequestId.HEADER])

    const id = new RequestFactory()
      .merge({ req: raw, config: { generateRequestId: true } })
      .create()
      .id()

    assert.match(id ?? '', /^[0-9a-f-]{36}$/)
  })

  test('sanitize leaves a request without the header alone', ({ assert }) => {
    const raw = RawRequest.with(undefined)
    RequestId.sanitize(raw, LOOPBACK)

    assert.notProperty(raw.headers, RequestId.HEADER)
  })

  test('through a real socket: the trusted proxy keeps its id, the long one is dropped', async ({
    assert,
  }) => {
    assert.equal(await EchoServer.idSeenFor(UUID, LOOPBACK), UUID)
    assert.equal(await EchoServer.idSeenFor('a'.repeat(65), LOOPBACK), '')
    assert.equal(await EchoServer.idSeenFor(UUID, NOBODY), '')
  })
})
