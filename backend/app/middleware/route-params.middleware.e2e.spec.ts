import { test } from '@japa/runner'

import { ErrorEnvelope } from '@maiyu/shared'

import { body } from '#tests/http-fixtures'

/**
 * The guard runs in the router stack, before the named `auth()` of the route (DECISIONS.md #967):
 * the anonymous request with a NUL in `:id` is 404 where the same request with a clean `:id` is
 * 401. The difference proves that the URL `%00` reaches the parameter decoded, and that the guard
 * answers before anything reads it.
 */
test.group('route-params middleware', () => {
  test('a NUL in a route parameter is 404 before the session is asked for', async ({
    client,
    assert,
  }) => {
    const response = await client.get('/storages/a%00b')

    response.assertStatus(404)
    assert.equal(body(response, ErrorEnvelope).code, 'RESOURCE_NOT_FOUND')
  })

  test('a control byte other than NUL is also 404', async ({ client }) => {
    const response = await client.get('/storages/a%1Fb')

    response.assertStatus(404)
  })

  test('a clean parameter goes on to the route, which asks for the session', async ({
    client,
  }) => {
    const response = await client.get('/storages/abc')

    response.assertStatus(401)
  })
})
