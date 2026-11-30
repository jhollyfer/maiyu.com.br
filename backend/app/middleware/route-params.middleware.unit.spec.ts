import {
  HttpContextFactory,
  RequestFactory,
} from '@adonisjs/core/factories/http'
import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import { BASE_LOCALE } from '@maiyu/shared'

import HTTPException from '#exceptions/http.exception'
import RouteParamsMiddleware from '#middleware/route-params.middleware'

async function run(params: Record<string, unknown>) {
  const context = new HttpContextFactory()
    .merge({ request: new RequestFactory().create() })
    .create()
  context.params = params
  context.i18n = i18nManager.locale(BASE_LOCALE)
  let reached = false

  try {
    await new RouteParamsMiddleware().handle(context, () => {
      reached = true
    })
  } catch (error) {
    if (error instanceof HTTPException)
      return { status: error.status, code: error.code, reached }
    throw error
  }

  return { status: 200, code: null, reached }
}

test.group('middleware > route-params (unit)', () => {
  test('clean parameters go on', async ({ assert }) => {
    const outcome = await run({ city: 'benjamin-constant', id: 'a1' })

    assert.deepEqual(outcome, { status: 200, code: null, reached: true })
  })

  test('a route with no parameter goes on', async ({ assert }) => {
    assert.isTrue((await run({})).reached)
  })

  test('a NUL in any parameter is 404 and the route is not reached', async ({
    assert,
  }) => {
    const outcome = await run({ city: 'benjamin-constant', slug: 'a\u0000b' })

    assert.deepEqual(outcome, {
      status: 404,
      code: 'RESOURCE_NOT_FOUND',
      reached: false,
    })
  })

  test('a C0, DEL or C1 control character is 404 too', async ({ assert }) => {
    for (const control of ['\u0009', '\u001f', '\u007f', '\u0085'])
      assert.equal((await run({ key: `a${control}b` })).status, 404, control)
  })

  test('a wildcard parameter is checked segment by segment', async ({
    assert,
  }) => {
    assert.equal((await run({ '*': ['docs', 'a\u0000'] })).status, 404)
    assert.isTrue((await run({ '*': ['docs', 'guia'] })).reached)
  })

  test('accents and other printable text are not control characters', async ({
    assert,
  }) => {
    assert.isTrue((await run({ name: 'São Paulo — Centro' })).reached)
  })
})
