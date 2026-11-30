import { createServer, type Server } from 'node:http'
import type { Socket } from 'node:net'

import app from '@adonisjs/core/services/app'
import { HeadObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { test } from '@japa/runner'

import {
  clientConfig,
  CONNECTION_TIMEOUT,
  REQUEST_TIMEOUT,
} from '#config/drive'
import { MultipartContract } from '#services/multipart/multipart.contract'

async function service(): Promise<MultipartContract> {
  return app.container.make(MultipartContract)
}

/**
 * The signature is computed locally (SigV4), without network: what is checked here is
 * what the URL pins, not the bucket (`_standards/backend.md` §5.4). The protocol
 * against the real bucket lives in `multipart.e2e.spec.ts`.
 */
test.group('services > multipart (unit)', () => {
  test('each part gets its own URL, with type and size pinned in the signature', async ({
    assert,
  }) => {
    const multipart = await service()

    const parts = await multipart.signParts('abc.png', 'upload-1', [
      { partNumber: 1, size: 5 * 1024 * 1024 },
      { partNumber: 2, size: 1024 },
    ])

    assert.deepEqual(
      parts.map((part) => part.partNumber),
      [1, 2],
    )
    for (const part of parts) {
      const url = new URL(part.url)
      assert.equal(url.searchParams.get('uploadId'), 'upload-1')
      assert.include(
        url.searchParams.get('X-Amz-SignedHeaders') ?? '',
        'content-length',
      )
    }
  })

  test('the single-part upload pins content-type and content-length', async ({
    assert,
  }) => {
    const multipart = await service()

    const url = new URL(
      await multipart.signSingle('abc.png', 'image/png', 1024),
    )
    const signed = url.searchParams.get('X-Amz-SignedHeaders') ?? ''

    assert.include(signed, 'content-type')
    assert.include(signed, 'content-length')
  })

  test('the whole-file URL lives five minutes and the part URL one hour', async ({
    assert,
  }) => {
    const multipart = await service()

    const single = new URL(
      await multipart.signSingle('abc.png', 'image/png', 1024),
    )
    const [part] = await multipart.signParts('abc.png', 'upload-1', [
      { partNumber: 1, size: 1024 },
    ])

    assert.equal(single.searchParams.get('X-Amz-Expires'), String(5 * 60))
    assert.equal(
      new URL(part?.url ?? 'http://missing').searchParams.get('X-Amz-Expires'),
      String(60 * 60),
    )
  })

  test('the requested expiry goes into the URL', async ({ assert }) => {
    const multipart = await service()

    const url = new URL(
      await multipart.signSingle('abc.png', 'image/png', 1024, 120),
    )

    assert.equal(url.searchParams.get('X-Amz-Expires'), '120')
  })
})

/**
 * The time ceiling of every call to the bucket (`config/drive.ts`, DECISIONS.md #986): the options
 * reach the client's `NodeHttpHandler`, and a bucket that never answers rejects the call instead of
 * holding it. A local server stands in for the bucket, so no network is used.
 */
test.group('config/drive > time ceiling (unit)', (group) => {
  const sockets = new Set<Socket>()
  let server: Server
  let endpoint = ''

  // A bucket that accepts the connection and never answers.
  group.each.setup(async () => {
    server = createServer(() => {})
    server.on('connection', (socket) => sockets.add(socket))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    if (address && typeof address === 'object')
      endpoint = `http://127.0.0.1:${address.port}`

    return () => {
      for (const socket of sockets) socket.destroy()
      sockets.clear()
      server.close()
    }
  })

  test('the client config sets the connection and request ceilings, and the request one throws', ({
    assert,
  }) => {
    assert.deepEqual(clientConfig.requestHandler, {
      connectionTimeout: CONNECTION_TIMEOUT,
      requestTimeout: REQUEST_TIMEOUT,
      throwOnRequestTimeout: true,
    })
    assert.equal(CONNECTION_TIMEOUT, 5_000)
    assert.equal(REQUEST_TIMEOUT, 120_000)
  })

  test('the S3 client built from the config carries the ceilings into its handler', async ({
    assert,
  }) => {
    const client = new S3Client({ ...clientConfig, endpoint, maxAttempts: 1 })
    const handler = client.config.requestHandler
    try {
      // The handler resolves its options on the first call; the call itself is cut short here.
      const call = client.send(
        new HeadObjectCommand({ Bucket: 'b', Key: 'k' }),
        { abortSignal: AbortSignal.timeout(300) },
      )
      await call.catch(() => undefined)

      // The SDK types the handler as a union of options and handlers, so the method is read as
      // `unknown` and narrowed here instead of typed by a cast.
      const configs: unknown = Reflect.get(handler, 'httpHandlerConfigs')
      if (typeof configs !== 'function')
        return assert.fail('the client has no Node HTTP handler')
      const resolved: unknown = Reflect.apply(configs, handler, [])
      assert.containsSubset(resolved, {
        connectionTimeout: CONNECTION_TIMEOUT,
        requestTimeout: REQUEST_TIMEOUT,
        throwOnRequestTimeout: true,
      })
    } finally {
      client.destroy()
    }
  })

  test('with throwOnRequestTimeout, a bucket that never answers rejects with TimeoutError', async ({
    assert,
  }) => {
    const client = new S3Client({
      ...clientConfig,
      endpoint,
      maxAttempts: 1,
      requestHandler: {
        connectionTimeout: CONNECTION_TIMEOUT,
        requestTimeout: 200,
        throwOnRequestTimeout: true,
      },
    })
    try {
      const started = Date.now()
      const error: unknown = await client
        .send(new HeadObjectCommand({ Bucket: 'b', Key: 'k' }))
        .then(
          () => null,
          (reason: unknown) => reason,
        )

      assert.instanceOf(error, Error)
      if (error instanceof Error) assert.equal(error.name, 'TimeoutError')
      assert.isBelow(Date.now() - started, 5_000)
    } finally {
      client.destroy()
    }
  })
})
