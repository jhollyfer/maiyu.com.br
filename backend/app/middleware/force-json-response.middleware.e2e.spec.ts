import { test } from '@japa/runner'

import { ErrorEnvelope } from '@maiyu/shared'

import { body } from '#tests/http-fixtures'

/**
 * The API only speaks JSON. Adonis picks the error format by `Accept` (HTML for a browser, JSON for
 * an API client), and a browser navigating sends `text/html`: without this middleware a 404 would go
 * out as a page (from adacaibs `force-json-response.middleware.e2e.spec.ts`;
 * _doc-lib/adonisjs.md#guides/basics/exception-handling,
 * https://docs.adonisjs.com/guides/basics/exception-handling).
 */
test.group('force-json-response middleware', () => {
  test('a browser asking for HTML gets the JSON envelope on an unknown route', async ({
    client,
    assert,
  }) => {
    const response = await client
      .get('/route-that-does-not-exist')
      .header('accept', 'text/html')

    response.assertStatus(404)
    assert.include(response.header('content-type') ?? '', 'application/json')
    assert.isString(body(response, ErrorEnvelope).code)
  })

  test('a browser asking for HTML gets JSON on a real route', async ({
    client,
    assert,
  }) => {
    const response = await client
      .get('/health-check')
      .header('accept', 'text/html')

    response.assertStatus(200)
    assert.include(response.header('content-type') ?? '', 'application/json')
  })
})
