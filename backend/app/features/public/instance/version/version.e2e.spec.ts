import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import { PublicInstanceVersionResponse } from '@maiyu/shared'

import { InstanceConfig } from '#config/instance'
import { body, keysOf } from '#tests/http-fixtures'

/** `GET /version` answers without a session, the proof of the deploy (`tooling.md` §10.1). */
test.group('public/instance > version', (group) => {
  group.each.teardown(() => app.container.restore(InstanceConfig))

  test('answers the running build without a session, and no proxy keeps it', async ({
    client,
    assert,
  }) => {
    app.container.swap(
      InstanceConfig,
      () => new InstanceConfig('3f2a9c1', '2026-11-28T12:00:00Z', 'test'),
    )

    const response = await client.get('/version')

    response.assertStatus(200)
    assert.deepEqual(body(response, PublicInstanceVersionResponse), {
      commit: '3f2a9c1',
      buildTime: '2026-11-28T12:00:00Z',
      environment: 'test',
    })
    assert.equal(response.header('cache-control'), 'no-store')
  })

  test('answers exactly commit, buildTime and environment', async ({
    client,
    assert,
  }) => {
    const response = await client.get('/version')

    response.assertStatus(200)
    assert.deepEqual(keysOf(response.body()), [
      'buildTime',
      'commit',
      'environment',
    ])
  })
})
