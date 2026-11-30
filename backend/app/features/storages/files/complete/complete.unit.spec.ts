import { test } from '@japa/runner'

import StoragesFileCompleteUseCase from './complete.use-case.ts'

import { StorageRepository } from '#repositories/storage/storage.repository'
import { MultipartContract } from '#services/multipart/multipart.contract'
import { StorageContract } from '#services/storage/storage.contract'
import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import {
  asSystemProcess,
  insideHttpContext,
} from '#tests/http-context-fixtures'
import {
  FILE_ID,
  pendingFile,
  storageDoubles,
  uploadedFile,
} from '#tests/storages-unit-fixtures'
import { UploadEvents } from '#tests/upload-events-fixtures'

/** The key the fake gives the first sealed copy, in the staged key's folder. */
const SEALED = 'sealed-1.png'

const HTML = new TextEncoder().encode('<html><script>x')

async function setup() {
  const doubles = storageDoubles()
  const useCase = await makeWithMemory(StoragesFileCompleteUseCase, [
    [StorageRepository, doubles.storages],
    [StorageContract, doubles.bucket],
    [MultipartContract, doubles.multipart],
  ])

  return { ...doubles, useCase }
}

test.group('storages/files > complete (unit)', (group) => {
  asSystemProcess(group)
  insideHttpContext(group)
  UploadEvents.silence(group)

  test('checks the size in the bucket and becomes UPLOADED', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put('capa.png', { contentLength: 1024 })

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(rightOf(result), { status: 'UPLOADED', uploadId: null })
  })

  test('single part: checks a sealed copy, keeps it and deletes the staged key (#951)', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put('capa.png', { contentLength: 1024 })

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(rightOf(result), { status: 'UPLOADED', path: SEALED })
    assert.deepEqual(bucket.copied, [SEALED])
    assert.deepEqual(bucket.discarded, ['capa.png'])
    assert.equal((await storages.findById(FILE_ID))?.snapshot().path, SEALED)
  })

  test('rewriting the staged key after complete does not change the served file', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put('capa.png', { contentLength: 1024 })
    const served = rightOf(await useCase.execute({ id: FILE_ID }))

    // The single-part URL is still valid: the client PUTs HTML over the key it signed.
    bucket.put('capa.png', { contentLength: 1024 }, HTML)

    assert.notEqual(served.path, 'capa.png')
    assert.equal((await bucket.head(served.path)).at(0), 0x89)
  })

  test('the call that marks the row emits storage:uploaded with the ids alone (#968, #1010)', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put('capa.png', { contentLength: 1024 })
    const events = UploadEvents.emitted()

    await useCase.execute({ id: FILE_ID })
    await useCase.execute({ id: FILE_ID })

    events.assertEmittedCount('storage:uploaded', 1)
    events.assertEmitted(
      'storage:uploaded',
      ({ data }) =>
        data.storageId === FILE_ID &&
        data.tenantId === pendingFile().snapshot().tenantId,
    )
    assert.lengthOf(events.all(), 1)
  })

  test('the call that loses the claim does not emit', async () => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put('capa.png', { contentLength: 1024 })
    storages.claimCompletion = async () => {
      await storages.save(uploadedFile())

      return null
    }
    const events = UploadEvents.emitted()

    await useCase.execute({ id: FILE_ID })

    events.assertNotEmitted('storage:uploaded')
  })

  test('a concurrent complete that marked first is the answer: the loser drops its own copy', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put('capa.png', { contentLength: 1024 })
    let saved = 0
    storages.claimCompletion = async () => {
      // The other call won between the read and the claim.
      await storages.save(uploadedFile())
      saved += 1

      return null
    }

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(rightOf(result), { status: 'UPLOADED', id: FILE_ID })
    assert.equal(saved, 1)
    // Its copy is nobody's; the staged key is the winner's to delete.
    assert.deepEqual(bucket.discarded, [SEALED])
  })

  test('a concurrent complete that already deleted the staged key: the answer is the winner', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    // The winner claimed and deleted the staged key before this call copied it.
    bucket.copy = async () => {
      await storages.save(uploadedFile())
      throw new Error('object missing from the bucket: capa.png')
    }

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(rightOf(result), { status: 'UPLOADED', id: FILE_ID })
  })

  test('a failure after sealing deletes the copy no row keeps: 500', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put('capa.png', { contentLength: 1024 })
    storages.claimCompletion = () => Promise.reject(new Error('database down'))

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(result.value, {
      status: 500,
      code: 'STORAGES_FILE_COMPLETE_ERROR',
    })
    assert.deepEqual(bucket.discarded, [SEALED])
    assert.equal(
      (await storages.findById(FILE_ID))?.snapshot().status,
      'PENDING',
    )
  })

  test('multipart asks the bucket to reassemble the parts', async ({
    assert,
  }) => {
    const { storages, bucket, multipart, useCase } = await setup()
    await storages.save(pendingFile({ uploadId: 'up' }))
    bucket.put('capa.png', { contentLength: 1024 })

    await useCase.execute({
      id: FILE_ID,
      parts: [{ partNumber: 1, etag: 'x' }],
    })

    assert.deepEqual(multipart.completed, ['capa.png'])
    // Closing the upload ends every part URL: the object stays, with no copy.
    assert.deepEqual(bucket.copied, [])
    assert.equal(
      (await storages.findById(FILE_ID))?.snapshot().path,
      'capa.png',
    )
  })

  test('multipart already closed by a concurrent complete: checks the assembled object', async ({
    assert,
  }) => {
    const { storages, bucket, multipart, useCase } = await setup()
    await storages.save(pendingFile({ uploadId: 'up' }))
    bucket.put('capa.png', { contentLength: 1024 })
    multipart.complete = () => Promise.reject(new Error('NoSuchUpload'))

    const result = await useCase.execute({ id: FILE_ID, parts: [] })

    assert.deepInclude(rightOf(result), {
      status: 'UPLOADED',
      path: 'capa.png',
    })
  })

  test('size different from the declared deletes binary and row: 422 STORAGE_SIZE_MISMATCH', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put('capa.png', { contentLength: 10 })

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(result.value, {
      status: 422,
      code: 'STORAGE_SIZE_MISMATCH',
    })
    assert.deepEqual(bucket.discarded, [SEALED, 'capa.png'])
    assert.isNull(await storages.findById(FILE_ID))
  })

  test('.png with SVG bytes deletes binary and row: 422 STORAGE_CONTENT_MISMATCH', async ({
    assert,
  }) => {
    const { storages, bucket, useCase } = await setup()
    await storages.save(pendingFile())
    bucket.put(
      'capa.png',
      { contentLength: 1024 },
      new TextEncoder().encode('<svg xmlns="http'),
    )

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(result.value, {
      status: 422,
      code: 'STORAGE_CONTENT_MISMATCH',
    })
    assert.deepEqual(bucket.discarded, [SEALED, 'capa.png'])
    assert.isNull(await storages.findById(FILE_ID))
  })

  test('confirming again returns the same record without querying the bucket', async ({
    assert,
  }) => {
    const { storages, useCase } = await setup()
    await storages.save(uploadedFile())

    const result = await useCase.execute({ id: FILE_ID })

    assert.equal(rightOf(result).status, 'UPLOADED')
  })

  test('nonexistent file is 404 STORAGE_NOT_FOUND', async ({ assert }) => {
    const { useCase } = await setup()

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(result.value, { status: 404, code: 'STORAGE_NOT_FOUND' })
  })

  test('bucket failure is 500 STORAGES_FILE_COMPLETE_ERROR', async ({
    assert,
  }) => {
    const { storages, useCase } = await setup()
    await storages.save(pendingFile())

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(result.value, {
      status: 500,
      code: 'STORAGES_FILE_COMPLETE_ERROR',
    })
  })
})
