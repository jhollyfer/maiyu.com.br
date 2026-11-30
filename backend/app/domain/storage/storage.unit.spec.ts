import { test } from '@japa/runner'

import { Storage } from './storage.entity.ts'

const NOW = new Date('2026-10-29T12:00:00Z')

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
])

const OPENING = {
  id: 'id',
  key: 'abc.png',
  originalName: 'capa.png',
  mimetype: 'image/png',
  size: 1024,
  uploadId: 'upload',
  partSize: 10,
  tenantId: null,
  customerId: null,
  uploadedBy: null,
  now: NOW,
}

function pending(): Storage {
  const opened = Storage.open(OPENING)
  if (opened.isLeft()) throw new Error(`open refused: ${opened.value.code}`)

  return opened.value
}

test.group('Storage', () => {
  test('is born PENDING with the key as the path', ({ assert }) => {
    const file = pending()

    assert.deepInclude(file.snapshot(), {
      status: 'PENDING',
      path: 'abc.png',
      filename: 'abc.png',
      uploadId: 'upload',
    })
    assert.isTrue(file.isPending())
  })

  test('a size that is not a positive whole number is STORAGE_SIZE_INVALID', ({
    assert,
  }) => {
    for (const size of [0, -1, 1.5, Number.NaN]) {
      assert.deepEqual(Storage.open({ ...OPENING, size }).value, {
        code: 'STORAGE_SIZE_INVALID',
        size,
      })
    }
  })

  test('a type without a known signature is STORAGE_TYPE_UNSUPPORTED', ({
    assert,
  }) => {
    const opened = Storage.open({ ...OPENING, mimetype: 'image/svg+xml' })

    assert.deepEqual(opened.value, {
      code: 'STORAGE_TYPE_UNSUPPORTED',
      mimetype: 'image/svg+xml',
    })
  })

  test('confirms when the size that went up is the declared one and drops the uploadId', ({
    assert,
  }) => {
    const file = pending()

    const result = file.complete({ contentLength: 1024, head: PNG }, NOW)

    assert.isTrue(result.isRight())
    assert.deepInclude(file.snapshot(), { status: 'UPLOADED', uploadId: null })
  })

  test('a size different from the declared one is STORAGE_SIZE_MISMATCH and does not confirm', ({
    assert,
  }) => {
    const file = pending()

    const result = file.complete({ contentLength: 10, head: PNG }, NOW)

    assert.deepEqual(result.value, {
      code: 'STORAGE_SIZE_MISMATCH',
      declared: 1024,
      received: 10,
    })
    assert.isTrue(file.isPending())
  })

  test('content that is not of the declared type is STORAGE_CONTENT_MISMATCH and does not confirm', ({
    assert,
  }) => {
    const file = pending()
    const svg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg"/>',
    )

    const result = file.complete(
      { contentLength: 1024, head: svg.subarray(0, 12) },
      NOW,
    )

    assert.deepEqual(result.value, {
      code: 'STORAGE_CONTENT_MISMATCH',
      mimetype: 'image/png',
    })
    assert.isTrue(file.isPending())
  })

  test('confirming again is idempotent, even with another size', ({
    assert,
  }) => {
    const file = pending()
    file.complete({ contentLength: 1024, head: PNG }, NOW)

    const again = file.complete({ contentLength: 1, head: PNG }, NOW)

    assert.isTrue(again.isRight())
    assert.isTrue(file.isUploaded())
  })

  test('relocate moves a PENDING file to the sealed key, path and filename (#951)', ({
    assert,
  }) => {
    const file = pending().relocate('sealed.png')

    assert.deepInclude(file.snapshot(), {
      path: 'sealed.png',
      filename: 'sealed.png',
    })
  })

  test('relocate leaves a confirmed file at the key it was checked at', ({
    assert,
  }) => {
    const file = pending()
    file.complete({ contentLength: 1024, head: PNG }, NOW)

    assert.equal(file.relocate('elsewhere.png').snapshot().path, 'abc.png')
  })

  test('PENDING always goes; UPLOADED only when unused', ({ assert }) => {
    const free = pending()
    const used = pending()
    used.complete({ contentLength: 1024, head: PNG }, NOW)

    assert.isTrue(free.remove(['avatar de usuário']).isRight())
    assert.deepEqual(used.remove(['avatar de usuário']).value, {
      code: 'STORAGE_IN_USE',
      usedBy: ['avatar de usuário'],
    })
    assert.isTrue(used.remove([]).isRight())
  })

  test('only a confirmed image waits for its web version', ({ assert }) => {
    const file = pending()
    assert.isFalse(file.isOptimizable(), 'PENDING is not optimized')

    file.complete({ contentLength: 1024, head: PNG }, NOW)
    assert.isTrue(file.isOptimizable())

    const pdf = Storage.restore({
      ...file.snapshot(),
      mimetype: 'application/pdf',
    })
    assert.isFalse(pdf.isOptimizable())

    // An end customer's file (a Pix receipt) keeps its bytes: its SHA-256 ties it to one charge.
    const receipt = Storage.restore({
      ...file.snapshot(),
      customerId: 'customer',
    })
    assert.isFalse(receipt.isOptimizable())
  })

  test('the web version gets a new key beside the original and the .webp label', ({
    assert,
  }) => {
    const file = Storage.restore({
      ...pending().snapshot(),
      path: 'acme/t-1/abc.png',
      filename: 'acme/t-1/abc.png',
      originalName: 'férias.da.família.PNG',
    })
    file.complete({ contentLength: 1024, head: PNG }, NOW)
    const later = new Date('2026-10-29T12:10:00Z')

    const optimized = file.optimized({ size: 300 }, later)

    assert.deepInclude(optimized?.snapshot(), {
      path: 'acme/t-1/abc.png.web.webp',
      filename: 'acme/t-1/abc.png.web.webp',
      mimetype: 'image/webp',
      originalName: 'férias.da.família.webp',
      size: 300,
      updatedAt: later,
    })
    assert.equal(file.snapshot().path, 'acme/t-1/abc.png', 'original untouched')
  })

  test('the web version is not optimized again', ({ assert }) => {
    const file = pending()
    file.complete({ contentLength: 1024, head: PNG }, NOW)
    const optimized = file.optimized({ size: 300 }, NOW)

    assert.isFalse(optimized?.isOptimizable() ?? true)
    assert.equal(
      optimized?.replacedPath(),
      'abc.png',
      'the original is derived from the key',
    )
    assert.isNull(file.replacedPath())
    assert.isNull(optimized?.optimized({ size: 1 }, NOW) ?? null)
  })
})
