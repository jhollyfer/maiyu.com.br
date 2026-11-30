import logger from '@adonisjs/core/services/logger'
import { test } from '@japa/runner'

import { TenantScope, TenantScopeMissingError } from '#core/tenant-scope'
import { Storage } from '#domain/storage/storage.entity'
import StoragesFileCompleteUseCase from '#features/storages/files/complete/complete.use-case'
import StoragesFileOptimizeUseCase from '#features/storages/files/optimize/optimize.use-case'
import OptimizeImageJob from '#jobs/optimize-image.job'
import { StorageRepository } from '#repositories/storage/storage.repository'
import { ClockContract } from '#services/clock/clock.contract'
import { ClockFake } from '#services/clock/clock.fake'
import { ImageProcessingContract } from '#services/image-processing/image-processing.contract'
import { ImageProcessingFake } from '#services/image-processing/image-processing.fake'
import { MultipartContract } from '#services/multipart/multipart.contract'
import { StorageContract } from '#services/storage/storage.contract'
import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import {
  asSystemProcess,
  insideHttpContext,
  scopedHttpContext,
} from '#tests/http-context-fixtures'
import {
  FILE_ID,
  PNG_HEAD,
  pendingFile,
  storageDoubles,
  uploadedFile,
} from '#tests/storages-unit-fixtures'

const STORAGE_ID = '8a7b6c5d-4e3f-4a2b-9c1d-0e9f8a7b6c5d'
const TENANT_ID = '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d'

test.group('jobs > optimize-image (unit)', (group) => {
  asSystemProcess(group)
  insideHttpContext(group)

  test('the payload is only the file id and its tenant, checked on entry', async ({
    assert,
  }) => {
    assert.deepEqual(
      await OptimizeImageJob.validator.validate({
        storageId: STORAGE_ID,
        tenantId: TENANT_ID,
      }),
      { storageId: STORAGE_ID, tenantId: TENANT_ID },
    )
    assert.deepEqual(
      await OptimizeImageJob.validator.validate({
        storageId: STORAGE_ID,
        tenantId: null,
      }),
      { storageId: STORAGE_ID, tenantId: null },
    )
    await assert.rejects(() =>
      OptimizeImageJob.validator.validate({
        storageId: 'not-an-id',
        tenantId: null,
      }),
    )
    // No tenant at all is refused: the job never runs without declaring one (#1010).
    await assert.rejects(() =>
      OptimizeImageJob.validator.validate({ storageId: STORAGE_ID }),
    )
    await assert.rejects(() => OptimizeImageJob.validator.validate(null))
  })

  test('with a worker it retries three times with a growing delay; with sync, never', ({
    assert,
  }) => {
    assert.equal(OptimizeImageJob.retryFor('redis').maxRetries, 3)
    assert.isFunction(OptimizeImageJob.retryFor('database').backoff)
    assert.deepEqual(OptimizeImageJob.retryFor('sync'), { maxRetries: 0 })
    assert.equal(OptimizeImageJob.options.timeout, '2m')
    assert.deepEqual(OptimizeImageJob.options.removeOnFail, { age: '7d' })
    assert.isUndefined(OptimizeImageJob.options.queue)
  })

  test('a failing dispatch is logged and never reaches the caller', async ({
    assert,
  }) => {
    const logged: unknown[] = []
    const error = logger.error.bind(logger)
    logger.error = (...args: unknown[]) => {
      logged.push(args[0])
    }
    try {
      await OptimizeImageJob.dispatchingWith(
        () => Promise.reject(new Error('queue down')),
        async () => {
          assert.isUndefined(
            OptimizeImageJob.enqueue({ storageId: STORAGE_ID, tenantId: null }),
          )
          await new Promise((resolve) => setImmediate(resolve))
        },
      )
    } finally {
      logger.error = error
    }

    assert.lengthOf(logged, 1)
  })

  test('a dispatcher that throws before returning a promise is logged too, and the upload answers', async ({
    assert,
  }) => {
    const doubles = storageDoubles()
    const useCase = await makeWithMemory(StoragesFileCompleteUseCase, [
      [StorageRepository, doubles.storages],
      [StorageContract, doubles.bucket],
      [MultipartContract, doubles.multipart],
    ])
    await doubles.storages.save(pendingFile())
    doubles.bucket.put('capa.png', { contentLength: 1024 })
    const logged: unknown[] = []
    const error = logger.error.bind(logger)
    logger.error = (...args: unknown[]) => {
      logged.push(args[0])
    }
    try {
      const result = await OptimizeImageJob.dispatchingWith(
        () => {
          throw new Error('queue manager not booted')
        },
        async () => {
          const answered = await useCase.execute({ id: FILE_ID })
          await new Promise((resolve) => setImmediate(resolve))

          return answered
        },
      )

      assert.equal(rightOf(result).status, 'UPLOADED')
    } finally {
      logger.error = error
    }

    assert.lengthOf(logged, 1)
    assert.sameMembers(Object.keys(logged[0] ?? {}), ['err', 'storageId'])
  })

  test('the upload complete answers while the job hangs: the listener does not wait for it', async ({
    assert,
  }) => {
    const doubles = storageDoubles()
    const useCase = await makeWithMemory(StoragesFileCompleteUseCase, [
      [StorageRepository, doubles.storages],
      [StorageContract, doubles.bucket],
      [MultipartContract, doubles.multipart],
    ])
    await doubles.storages.save(pendingFile())
    doubles.bucket.put('capa.png', { contentLength: 1024 })
    const dispatched: string[] = []
    // The `sync` run of a job whose bucket is down: it never settles within the request.
    const result = await OptimizeImageJob.dispatchingWith(
      ({ storageId }) => {
        dispatched.push(storageId)

        return new Promise(() => {})
      },
      () => useCase.execute({ id: FILE_ID }),
    )

    assert.equal(rightOf(result).status, 'UPLOADED')
    assert.deepEqual(
      dispatched,
      [FILE_ID],
      'the listener of start/events.ts ran',
    )
  })
})

/**
 * The real job, hydrated as the worker hydrates it, over the real use case and the in-memory
 * repository: outside a request it declares the payload's tenant (`TenantScope.of`, #1010), so the
 * row of another tenant is not found and nothing of it is touched.
 */
test.group('jobs > optimize-image runs in the row tenant (unit)', (group) => {
  const OTHER_TENANT = '9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f'
  const within = scopedHttpContext(group)
  /** The job hydrated as the worker hydrates it, over a file of `TENANT_ID`. */
  async function prepared(tenantId: string | null) {
    const doubles = storageDoubles()
    const useCase = await makeWithMemory(StoragesFileOptimizeUseCase, [
      [StorageRepository, doubles.storages],
      [StorageContract, doubles.bucket],
      [ImageProcessingContract, new ImageProcessingFake()],
      [ClockContract, new ClockFake()],
    ])
    await doubles.storages.save(
      Storage.restore({ ...uploadedFile().snapshot(), tenantId: TENANT_ID }),
    )
    doubles.bucket.putBytes('capa.png', new Uint8Array([...PNG_HEAD, 1, 2]))

    const job = new OptimizeImageJob(useCase)
    job.$hydrate(
      { storageId: FILE_ID, tenantId },
      {
        jobId: 'job-1',
        name: 'OptimizeImageJob',
        attempt: 1,
        queue: 'default',
        priority: 5,
        acquiredAt: new Date(),
        stalledCount: 0,
      },
    )

    return { doubles, job }
  }

  async function run(tenantId: string | null) {
    const { doubles, job } = await prepared(tenantId)
    await job.execute()

    return doubles
  }

  test('the payload tenant is the row tenant: the file is optimized', async ({
    assert,
  }) => {
    const { bucket } = await run(TENANT_ID)

    assert.deepEqual(bucket.discarded, ['capa.png'])
  })

  test('with the sync adapter inside the upload request, the job still works only in the row tenant (#1012)', async ({
    assert,
  }) => {
    // The request of an end customer of another tenant: `of` inside it would be refused.
    await within(TenantScope.ofCustomer('account-1', OTHER_TENANT))
    const { doubles, job } = await prepared(TENANT_ID)
    let ran: Promise<void> = Promise.resolve()
    // What `sync` does: the job runs inside the dispatch call.
    await OptimizeImageJob.dispatchingWith(
      () => {
        ran = job.execute()

        return ran
      },
      async () => {
        OptimizeImageJob.enqueue({ storageId: FILE_ID, tenantId: TENANT_ID })
        await new Promise((resolve) => setImmediate(resolve))
      },
    )
    await ran

    assert.deepEqual(doubles.bucket.discarded, ['capa.png'])
    // The request goes on with its own scope.
    assert.isTrue(TenantScope.current()?.customer)
  })

  test('another tenant in the payload finds nothing and touches nothing', async ({
    assert,
  }) => {
    const { bucket } = await run(OTHER_TENANT)

    assert.deepEqual(bucket.discarded, [])
    assert.lengthOf([...bucket.written.keys()], 0)
  })

  test('the same read with no declared scope throws instead of reading every tenant', async ({
    assert,
  }) => {
    const doubles = storageDoubles()
    await doubles.storages.save(
      Storage.restore({ ...uploadedFile().snapshot(), tenantId: TENANT_ID }),
    )

    await assert.rejects(
      () => doubles.storages.findUploaded(FILE_ID),
      TenantScopeMissingError,
    )
  })
})
