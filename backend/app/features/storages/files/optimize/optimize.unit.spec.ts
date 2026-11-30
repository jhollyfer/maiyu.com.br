import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import StoragesFileOptimizeUseCase from './optimize.use-case.ts'

import { Storage } from '#domain/storage/storage.entity'
import { StorageRepository } from '#repositories/storage/storage.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { ImageProcessingContract } from '#services/image-processing/image-processing.contract'
import { ImageProcessingFake } from '#services/image-processing/image-processing.fake'
import { StorageContract } from '#services/storage/storage.contract'
import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import { asSystemProcess } from '#tests/http-context-fixtures'
import {
  FILE_ID,
  PNG_HEAD,
  storageDoubles,
  uploadedFile,
} from '#tests/storages-unit-fixtures'

const ORIGINAL = new Uint8Array([...PNG_HEAD, 1, 2, 3, 4])
const WEB_PATH = 'capa.png.web.webp'

async function setup() {
  const doubles = storageDoubles()
  const images = new ImageProcessingFake()
  const useCase = await makeWithMemory(StoragesFileOptimizeUseCase, [
    [StorageRepository, doubles.storages],
    [StorageContract, doubles.bucket],
    [ImageProcessingContract, images],
    [ClockContract, new ClockFake()],
  ])
  const logger = (await app.container.make('logger')).child({
    job: 'optimize-image',
  })

  return { ...doubles, images, useCase, logger }
}

test.group('storages/files > optimize (unit)', (group) => {
  asSystemProcess(group)
  test('writes the web version under a new key, moves the row, then deletes the original', async ({
    assert,
  }) => {
    const { storages, bucket, images, useCase, logger } = await setup()
    await storages.save(uploadedFile())
    bucket.putBytes('capa.png', ORIGINAL)

    const result = await useCase.execute({ id: FILE_ID, logger })

    assert.equal(rightOf(result), 'optimized')
    assert.deepEqual(images.received, [ORIGINAL])
    assert.equal(bucket.written.get(WEB_PATH)?.mimetype, 'image/webp')
    assert.deepEqual(bucket.discarded, ['capa.png'])
    assert.deepInclude((await storages.findUploaded(FILE_ID))?.snapshot(), {
      path: WEB_PATH,
      filename: WEB_PATH,
      mimetype: 'image/webp',
      originalName: 'capa.webp',
      size: ImageProcessingFake.MARKER.byteLength + ORIGINAL.byteLength,
    })
  })

  test('reads the key the row points to: the sealed copy of the complete (#951)', async ({
    assert,
  }) => {
    const { storages, bucket, images, useCase, logger } = await setup()
    const sealed = 'acme/t-1/sealed-1.png'
    await storages.save(
      Storage.restore({
        ...uploadedFile().snapshot(),
        path: sealed,
        filename: sealed,
      }),
    )
    bucket.putBytes('acme/t-1/sealed-1.png', ORIGINAL)

    assert.equal(
      rightOf(await useCase.execute({ id: FILE_ID, logger })),
      'optimized',
    )
    assert.deepEqual(images.received, [ORIGINAL])
    assert.deepEqual(bucket.discarded, ['acme/t-1/sealed-1.png'])
    assert.equal(
      (await storages.findUploaded(FILE_ID))?.snapshot().path,
      'acme/t-1/sealed-1.png.web.webp',
    )
  })

  test('an end customer file (a Pix receipt) is skipped: its digest ties it to one charge (#400)', async ({
    assert,
  }) => {
    const { storages, bucket, images, useCase, logger } = await setup()
    await storages.save(
      Storage.restore({ ...uploadedFile().snapshot(), customerId: 'customer' }),
    )
    bucket.putBytes('capa.png', ORIGINAL)

    assert.equal(
      rightOf(await useCase.execute({ id: FILE_ID, logger })),
      'skipped',
    )
    assert.isEmpty(images.received)
    assert.isEmpty(bucket.discarded)
  })

  test('running again on the web version does nothing (idempotent by state)', async ({
    assert,
  }) => {
    const { storages, bucket, images, useCase, logger } = await setup()
    await storages.save(uploadedFile())
    bucket.putBytes('capa.png', ORIGINAL)
    await useCase.execute({ id: FILE_ID, logger })

    const again = await useCase.execute({ id: FILE_ID, logger })

    assert.equal(rightOf(again), 'skipped')
    assert.lengthOf(images.received, 1)
  })

  test('a refused image (corrupt, pixel bomb) keeps the original and the row', async ({
    assert,
  }) => {
    const { storages, bucket, images, useCase, logger } = await setup()
    await storages.save(uploadedFile())
    bucket.putBytes('capa.png', ORIGINAL)
    images.refuse()

    const result = await useCase.execute({ id: FILE_ID, logger })

    assert.equal(rightOf(result), 'refused')
    assert.isEmpty(bucket.discarded)
    assert.equal(
      (await storages.findUploaded(FILE_ID))?.snapshot().path,
      'capa.png',
    )
  })

  test('a claim that fails with the row still on the original: the object written here goes', async ({
    assert,
  }) => {
    const { storages, bucket, useCase, logger } = await setup()
    await storages.save(uploadedFile())
    bucket.putBytes('capa.png', ORIGINAL)
    storages.claimOptimization = () => Promise.resolve(false)

    const result = await useCase.execute({ id: FILE_ID, logger })

    assert.equal(rightOf(result), 'lost-race')
    assert.deepEqual(bucket.discarded, [WEB_PATH])
  })

  test('a file deleted between the write and the claim: the web version goes too', async ({
    assert,
  }) => {
    const { storages, bucket, useCase, logger } = await setup()
    const file = uploadedFile()
    await storages.save(file)
    bucket.putBytes('capa.png', ORIGINAL)
    storages.claimOptimization = async () => {
      await storages.delete(file)

      return false
    }

    assert.equal(
      rightOf(await useCase.execute({ id: FILE_ID, logger })),
      'lost-race',
    )
    assert.deepEqual(bucket.discarded, [WEB_PATH])
  })

  test('another run moved the row first: the web key is the winner, nothing is deleted', async ({
    assert,
  }) => {
    const { storages, bucket, useCase, logger } = await setup()
    const file = uploadedFile()
    await storages.save(file)
    bucket.putBytes('capa.png', ORIGINAL)
    storages.claimOptimization = async (web) => {
      await storages.save(web)

      return false
    }

    assert.equal(
      rightOf(await useCase.execute({ id: FILE_ID, logger })),
      'lost-race',
    )
    assert.isEmpty(bucket.discarded)
  })

  test('the original that failed to go after the claim goes on the retry (no GPS copy left)', async ({
    assert,
  }) => {
    const { storages, bucket, useCase, logger } = await setup()
    await storages.save(uploadedFile())
    bucket.putBytes('capa.png', ORIGINAL)
    const discard = bucket.discard.bind(bucket)
    bucket.discard = () => Promise.reject(new Error('bucket down'))
    logger.error = () => {}

    const first = await useCase.execute({ id: FILE_ID, logger })
    assert.isTrue(first.isLeft(), 'the queue retries')
    assert.equal(
      (await storages.findUploaded(FILE_ID))?.snapshot().path,
      WEB_PATH,
    )

    bucket.discard = discard
    const retry = await useCase.execute({ id: FILE_ID, logger })

    assert.equal(rightOf(retry), 'skipped')
    assert.deepEqual(bucket.discarded, ['capa.png'])
  })

  test('a file that is not an optimizable image, or is gone, is skipped without reading the bucket', async ({
    assert,
  }) => {
    const { storages, images, useCase, logger } = await setup()
    const pdf = Storage.restore({
      ...uploadedFile().snapshot(),
      mimetype: 'application/pdf',
    })
    await storages.save(pdf)

    assert.equal(
      rightOf(await useCase.execute({ id: FILE_ID, logger })),
      'skipped',
    )
    assert.equal(
      rightOf(await useCase.execute({ id: 'missing', logger })),
      'skipped',
    )
    assert.isEmpty(images.received)
  })

  test('an original above the byte ceiling is not read into memory', async ({
    assert,
  }) => {
    const { storages, images, useCase, logger } = await setup()
    await storages.save(
      Storage.restore({
        ...uploadedFile().snapshot(),
        size: StoragesFileOptimizeUseCase.MAX_INPUT_BYTES + 1,
      }),
    )

    assert.equal(
      rightOf(await useCase.execute({ id: FILE_ID, logger })),
      'too-large',
    )
    assert.isEmpty(images.received)
  })

  test('when the bucket fails, is 500 STORAGES_FILE_OPTIMIZE_ERROR on the job logger', async ({
    assert,
  }) => {
    const { storages, useCase, logger } = await setup()
    await storages.save(uploadedFile())
    let logged = 0
    logger.error = () => {
      logged += 1
    }

    const result = await useCase.execute({ id: FILE_ID, logger })

    assert.isTrue(result.isLeft())
    assert.deepInclude(result.value, {
      status: 500,
      code: 'STORAGES_FILE_OPTIMIZE_ERROR',
    })
    assert.equal(logged, 1)
  })
})
