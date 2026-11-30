import { createHash } from 'node:crypto'

import app from '@adonisjs/core/services/app'
import drive from '@adonisjs/drive/services/main'
import { test } from '@japa/runner'

import { StorageContract } from '#services/storage/storage.contract'
import { pngBytes } from '#tests/storages-fixtures'

/**
 * The real bucket adapter against local S3 (`_standards/architecture.md` §8):
 * the key comes from the type, and the bytes, size and signed URL come from the stored object.
 */
test.group('services > storage > bucket real', (group) => {
  let storage: StorageContract
  const written: Array<string> = []

  group.setup(async () => {
    storage = await app.container.make(StorageContract)
  })

  group.teardown(async () => {
    await Promise.all(written.map((path) => drive.use().delete(path)))
  })

  test('the key carries the type extension and never repeats', ({ assert }) => {
    const first = storage.key('image/png', null)

    assert.match(first, /^platform\/[0-9a-f-]{36}\.png$/)
    assert.notEqual(first, storage.key('image/png', null))
  })

  test('metadata and head read the stored object', async ({ assert }) => {
    const path = storage.key('image/png', null)
    written.push(path)
    await drive.use().put(path, pngBytes(2048), { contentType: 'image/png' })

    const metadata = await storage.metadata(path)
    const head = await storage.head(path)

    assert.equal(metadata.contentLength, 2048)
    assert.lengthOf(head, 12)
  })

  test('sha256 digests the whole object, not only its head', async ({
    assert,
  }) => {
    const path = storage.key('image/png', null)
    const content = pngBytes(4096)
    written.push(path)
    await drive.use().put(path, content, { contentType: 'image/png' })

    assert.equal(
      await storage.sha256(path),
      createHash('sha256').update(content).digest('hex'),
    )
  })

  test('write stores the bytes with their type, and read returns them whole', async ({
    assert,
  }) => {
    const path = storage.key('image/webp', null)
    const content = pngBytes(3072)
    written.push(path)

    await storage.write(path, content, 'image/webp')

    assert.isTrue(
      Buffer.from(await storage.read(path)).equals(Buffer.from(content)),
    )
    assert.equal(
      (await drive.use().getMetaData(path)).contentType,
      'image/webp',
    )
  })

  test('seal copies to a fresh key in the same folder, and the copy outlives a rewrite of the source (#951)', async ({
    assert,
  }) => {
    const path = storage.key('image/png', null)
    const original = pngBytes(1024)
    written.push(path)
    await drive.use().put(path, original, { contentType: 'image/png' })

    const sealed = await storage.seal(path)
    written.push(sealed)
    await drive.use().put(path, pngBytes(1024, 0x20), {
      contentType: 'image/png',
    })

    assert.match(sealed, /^platform\/[0-9a-f-]{36}\.png$/)
    assert.notEqual(sealed, path)
    assert.deepEqual(
      new Uint8Array(await drive.use().getBytes(sealed)),
      original,
    )
  })

  test('seal of a missing object rejects', async ({ assert }) => {
    await assert.rejects(() => storage.seal(storage.key('image/png', null)))
  })

  test('the signed read URL delivers the object', async ({ assert }) => {
    const path = storage.key('image/png', null)
    written.push(path)
    await drive.use().put(path, pngBytes(512), { contentType: 'image/png' })

    const response = await fetch(await storage.signedUrl(path))

    assert.equal(response.status, 200)
    const received = await response.arrayBuffer()

    assert.equal(received.byteLength, 512)
  })

  test('the signed download carries the original name in Content-Disposition', async ({
    assert,
  }) => {
    const path = storage.key('image/png', null)
    written.push(path)
    await drive.use().put(path, pngBytes(256), { contentType: 'image/png' })

    const url = await storage.signedDownload({
      path,
      mimetype: 'image/png',
      originalName: 'relatório.png',
    })
    const response = await fetch(url)

    assert.equal(response.status, 200)
    assert.include(
      response.headers.get('content-disposition') ?? '',
      "filename*=UTF-8''",
    )
  })

  test('discard deletes the binary from the bucket', async ({ assert }) => {
    const path = storage.key('image/png', null)
    await drive.use().put(path, pngBytes(128), { contentType: 'image/png' })

    await storage.discard(path)

    assert.isFalse(await drive.use().exists(path))
  })
})
