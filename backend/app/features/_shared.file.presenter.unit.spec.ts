import { test } from '@japa/runner'

import { StoragesFilePublicResponse } from '@maiyu/shared'

import { FilePresenter } from './_shared.file.presenter.ts'

/** The file as the staff routes carry it: with the key, the object name and the upload data. */
function signed(id: string) {
  return {
    id,
    filename: `${id}.png`,
    originalName: 'foto.png',
    mimetype: 'image/png',
    size: 1024,
    path: `acme/${id}.png`,
    status: 'UPLOADED',
    uploadId: 'upload-1',
    partSize: 5_242_880,
    url: `https://bucket.example/acme/${id}.png?X-Amz-Signature=abc`,
  } as const
}

const ONE = '0b9f3c1e-6d2a-4f6b-9a51-2c7e8d4f1a33'
const TWO = '1c0a4d2f-7e3b-4a7c-8b62-3d8f9e5a2b44'

test.group('features > file presenter (unit)', () => {
  test('the public file carries only the allowlist: no path, filename or upload data', ({
    assert,
  }) => {
    const file = FilePresenter.public(signed(ONE))

    assert.deepEqual(file, {
      id: ONE,
      originalName: 'foto.png',
      mimetype: 'image/png',
      size: 1024,
      url: signed(ONE).url,
    })
    assert.deepEqual(StoragesFilePublicResponse.parse(file), file)
  })

  test('no file is null, so an optional cover stays optional', ({ assert }) => {
    assert.isNull(FilePresenter.public(null))
  })

  test('the gallery comes out reduced and in the order it came', ({
    assert,
  }) => {
    const files = FilePresenter.publicList([signed(TWO), signed(ONE)])

    assert.deepEqual(
      files.map((file) => file.id),
      [TWO, ONE],
    )
    assert.deepEqual(Object.keys(files[0] ?? {}).toSorted(), [
      'id',
      'mimetype',
      'originalName',
      'size',
      'url',
    ])
  })
})
