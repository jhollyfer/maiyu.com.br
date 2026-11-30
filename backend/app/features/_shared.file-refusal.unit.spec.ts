import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import { BASE_LOCALE } from '@maiyu/shared'

import { FileRefusal } from './_shared.file-refusal.ts'

const i18n = i18nManager.locale(BASE_LOCALE)

test.group('features > file-refusal (unit)', () => {
  test('a file the payload may not attach is 422 STORAGE_NOT_ATTACHABLE on the field that sent the id', ({
    assert,
  }) => {
    const refusal = FileRefusal.notAttachable(i18n, 'coverId')

    assert.equal(refusal.status, 422)
    assert.equal(refusal.code, 'STORAGE_NOT_ATTACHABLE')
    assert.equal(refusal.message, i18n.t('files.not_attachable'))
    assert.deepEqual(refusal.errors, {
      coverId: i18n.t('files.not_attachable_field'),
    })
    assert.notInclude(refusal.message, 'files.')
    assert.notInclude(refusal.errors?.coverId ?? '', 'files.')
  })

  test('each field of the same payload gets its own entry', ({ assert }) => {
    assert.deepEqual(
      Object.keys(FileRefusal.notAttachable(i18n, 'imageIds').errors ?? {}),
      ['imageIds'],
    )
  })
})
