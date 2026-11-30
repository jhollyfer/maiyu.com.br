import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import { BASE_LOCALE } from '@maiyu/shared'

import { PublicError } from '#core/public-error'
import HTTPException from '#exceptions/http.exception'

test.group('core > public error', () => {
  const i18n = i18nManager.locale(BASE_LOCALE)

  test('a known failure passes with its own code, message and field errors', ({
    assert,
  }) => {
    const failure = HTTPException.Conflict('Já existe', 'ALREADY_EXISTS', {
      email: 'Em uso',
    })

    assert.deepEqual(PublicError.of(failure, i18n), {
      message: 'Já existe',
      status: 409,
      code: 'ALREADY_EXISTS',
      errors: { email: 'Em uso' },
    })
  })

  test('an unknown error becomes the generic 500, never its own text', ({
    assert,
  }) => {
    const leak = new Error(
      'insert into "users" violates "users_email_unique" at 10.0.0.7',
      { cause: new Error('sk-live-123') },
    )
    const payload = PublicError.of(leak, i18n)

    assert.deepEqual(payload, {
      message: i18n.t('errors.internal'),
      status: 500,
      code: 'SERVER_ERROR',
    })
    assert.notInclude(JSON.stringify(payload), 'users_email_unique')
    assert.notInclude(JSON.stringify(payload), 'sk-live')
  })

  test('a thrown value that is not an Error also becomes the generic 500', ({
    assert,
  }) => {
    assert.equal(
      PublicError.of('ECONNREFUSED 10.0.0.7:5432', i18n).code,
      'SERVER_ERROR',
    )
    assert.equal(PublicError.of(undefined, i18n).status, 500)
  })

  test('the generic message is in the language of the translator', ({
    assert,
  }) => {
    const english = i18nManager.locale('en')

    assert.equal(
      PublicError.of(new Error('x'), english).message,
      english.t('errors.internal'),
    )
  })
})
