import router from '@adonisjs/core/services/router'
import { test } from '@japa/runner'

import { ErrorEnvelope } from '@maiyu/shared'

import { middleware } from '#start/kernel'
import { body, resetDatabase, signInWithFactory } from '#tests/http-fixtures'

const FORGOTTEN = '/__test/session-required/forgotten'
const DECLARED = '/__test/session-required/declared'

/** How many times the body of the forgotten route ran, whatever was answered. */
class Effect {
  static calls = 0
}

/**
 * A route that only exists for this spec, written as the mistake the guard is for: no `auth()`,
 * no `silentAuth()`, no `public()`. `POST`, so the walk of the `GET` routes
 * (`response-leak.e2e.spec.ts`) does not read it.
 */
router.post(FORGOTTEN, ({ response }) => {
  Effect.calls += 1

  return response.created({ done: true })
})

/** The same route written right, with its door: what the guard lets through. */
router
  .post(DECLARED, ({ response }) => response.created({ done: true }))
  .use(middleware.public())

/**
 * Deny by default through the real kernel (`session-required.middleware.ts`, DECISIONS.md #1112):
 * the route that names no door answers 401 to everyone, before its body is read.
 */
test.group('middleware > session required (e2e)', (group) => {
  group.each.setup(() => {
    Effect.calls = 0

    return resetDatabase()
  })

  test('a route with no door is 401 AUTHENTICATION_REQUIRED without a session', async ({
    client,
    assert,
  }) => {
    const response = await client.post(FORGOTTEN).json({})

    response.assertStatus(401)
    assert.equal(body(response, ErrorEnvelope).code, 'AUTHENTICATION_REQUIRED')
    assert.equal(Effect.calls, 0)
  })

  test('a session does not open the route that forgot its door', async ({
    client,
    assert,
  }) => {
    const { session } = await signInWithFactory(client, 'staff')

    const response = await client.post(FORGOTTEN).cookies(session).json({})

    response.assertStatus(401)
    assert.equal(Effect.calls, 0)
  })

  test('the refusal comes before the body: a body over the bodyparser limit is still 401', async ({
    client,
    assert,
  }) => {
    // Over the 1mb of `config/bodyparser.ts`: once read, the bodyparser answers 413.
    const oversized = { filler: 'a'.repeat(2 * 1024 * 1024) }

    const forgotten = await client.post(FORGOTTEN).json(oversized)
    // The same body on a route with a door reaches the bodyparser, which refuses it.
    const parsed = await client.post(DECLARED).json(oversized)

    forgotten.assertStatus(401)
    parsed.assertStatus(413)
    assert.equal(Effect.calls, 0)
  })

  test('a route that declares public() answers without a session', async ({
    client,
  }) => {
    const declared = await client.post(DECLARED).json({})
    const health = await client.get('/health-check')

    declared.assertStatus(201)
    health.assertStatus(200)
  })
})
