import { test } from '@japa/runner'

import PublicInstanceVersionUseCase from './version.use-case.ts'

import { InstanceConfig } from '#config/instance'

test.group('public/instance > version (unit)', () => {
  test('answers the commit, the build time and the environment of the process', async ({
    assert,
  }) => {
    const useCase = new PublicInstanceVersionUseCase(
      new InstanceConfig('3f2a9c1', '2026-11-28T12:00:00Z', 'production'),
    )

    const result = await useCase.execute()

    assert.isTrue(result.isRight())
    assert.deepEqual(result.value, {
      commit: '3f2a9c1',
      buildTime: '2026-11-28T12:00:00Z',
      environment: 'production',
    })
  })

  test('a build without the values answers null, never a made-up version', async ({
    assert,
  }) => {
    const useCase = new PublicInstanceVersionUseCase(
      new InstanceConfig(null, null, 'test'),
    )

    assert.deepEqual((await useCase.execute()).value, {
      commit: null,
      buildTime: null,
      environment: 'test',
    })
  })
})
