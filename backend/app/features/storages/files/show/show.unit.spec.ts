import { test } from '@japa/runner'

import StoragesFileShowUseCase from './show.use-case.ts'

import { StorageRepository } from '#repositories/storage/storage.repository'
import { makeWithMemory } from '#tests/container-fixtures'
import { rightOf } from '#tests/either-fixtures'
import {
  asSystemProcess,
  insideHttpContext,
} from '#tests/http-context-fixtures'
import {
  FILE_ID,
  storageDoubles,
  uploadedFile,
} from '#tests/storages-unit-fixtures'

async function setup() {
  const { storages } = storageDoubles()
  const useCase = await makeWithMemory(StoragesFileShowUseCase, [
    [StorageRepository, storages],
  ])

  return { storages, useCase }
}

test.group('storages/files > show (unit)', (group) => {
  asSystemProcess(group)
  insideHttpContext(group)

  test('returns the record with the url', async ({ assert }) => {
    const { storages, useCase } = await setup()
    await storages.save(uploadedFile())

    const file = rightOf(await useCase.execute({ id: FILE_ID }))

    assert.deepInclude(file, {
      id: FILE_ID,
      originalName: 'capa.png',
      status: 'UPLOADED',
    })
    assert.isString(file.url)
  })

  test('nonexistent file is 404 STORAGE_NOT_FOUND', async ({ assert }) => {
    const { useCase } = await setup()

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(result.value, { status: 404, code: 'STORAGE_NOT_FOUND' })
  })

  test('repository failure is 500 STORAGES_FILE_SHOW_ERROR', async ({
    assert,
  }) => {
    const { storages, useCase } = await setup()
    storages.detail = async () => {
      throw new Error('database down')
    }

    const result = await useCase.execute({ id: FILE_ID })

    assert.deepInclude(result.value, {
      status: 500,
      code: 'STORAGES_FILE_SHOW_ERROR',
    })
  })
})
