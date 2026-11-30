import { test } from '@japa/runner'

import { ErrorEnvelope, AccountProfileShowResponse } from '@maiyu/shared'

import { SESSION_TOKEN } from '#config/session-token'
import { body, resetDatabase, signInWithFactory } from '#tests/http-fixtures'

/** A private route of the kit, behind `middleware.auth()` on its group (`start/routes.ts`). */
const PRIVATE = '/account/profile'

/**
 * `AuthMiddleware` through the real kernel: it is what stands between a cookie and `ctx.actor`, so
 * a refusal it stops making is a private route open to anyone. Each case is a way in that must stay
 * shut, and the last one is the way in that must stay open. From adacaibs
 * `auth.middleware.e2e.spec.ts`; every 401 carries `AUTHENTICATION_REQUIRED`.
 */
test.group('middleware > auth (e2e)', (group) => {
  group.each.setup(() => resetDatabase())

  test('without a cookie, the read and the write are 401', async ({
    client,
    assert,
  }) => {
    const read = await client.get(PRIVATE)
    const write = await client.put(PRIVATE).json({ name: 'Anyone' })

    read.assertStatus(401)
    write.assertStatus(401)
    assert.equal(body(read, ErrorEnvelope).code, 'AUTHENTICATION_REQUIRED')
    assert.equal(body(write, ErrorEnvelope).code, 'AUTHENTICATION_REQUIRED')
  })

  test('a token nobody issued is 401', async ({ client, assert }) => {
    const response = await client
      .get(PRIVATE)
      .cookie(SESSION_TOKEN.ACCESS, 'oat_token-nobody-issued')

    response.assertStatus(401)
    assert.equal(body(response, ErrorEnvelope).code, 'AUTHENTICATION_REQUIRED')
  })

  test('the refresh token sent as the access cookie is 401', async ({
    client,
  }) => {
    const { session } = await signInWithFactory(client)

    const response = await client
      .get(PRIVATE)
      .cookie(SESSION_TOKEN.ACCESS, session[SESSION_TOKEN.REFRESH] ?? '')

    response.assertStatus(401)
  })

  test('a token revoked by the sign-out is 401', async ({ client }) => {
    const { session } = await signInWithFactory(client)
    ;(
      await client.post('/authentication/sign-out').cookies(session)
    ).assertStatus(204)

    const response = await client.get(PRIVATE).cookies(session)

    response.assertStatus(401)
  })

  test('a live session passes, as the account that signed in', async ({
    client,
    assert,
  }) => {
    const { user, session } = await signInWithFactory(client)

    const response = await client.get(PRIVATE).cookies(session)

    response.assertStatus(200)
    assert.equal(body(response, AccountProfileShowResponse).id, user.id)
  })
})
