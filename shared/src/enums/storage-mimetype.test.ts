import { describe, expect, it } from 'vitest'

import {
  KIT_STORAGE_TYPES,
  PROJECT_STORAGE_TYPES,
  RECEIPT_MIMETYPES,
  STORAGE_MIMETYPES,
  STORAGE_SIGNATURE_BYTES,
  STORAGE_SIGNATURE_FAMILY,
  StorageTypeCatalog,
  type StorageType,
} from './storage-mimetype.js'

const ZIP: StorageType = {
  extension: 'docx',
  signature: STORAGE_SIGNATURE_FAMILY.ZIP,
}

describe('RECEIPT_MIMETYPES', () => {
  it('is the images and the pdf of the upload list, and no audio', () => {
    expect(RECEIPT_MIMETYPES).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'application/pdf',
    ])
  })

  it('is a subset of what the upload accepts', () => {
    for (const mimetype of RECEIPT_MIMETYPES)
      expect(STORAGE_MIMETYPES).toContain(mimetype)
  })
})

describe('STORAGE_MIMETYPES', () => {
  it("is the kit's types and then the project's, each one once", () => {
    expect(STORAGE_MIMETYPES).toEqual([
      ...Object.keys(KIT_STORAGE_TYPES),
      ...Object.keys(PROJECT_STORAGE_TYPES),
    ])
    expect(new Set(STORAGE_MIMETYPES).size).toBe(STORAGE_MIMETYPES.length)
  })

  it('every accepted type has an extension and a signature', () => {
    for (const mimetype of STORAGE_MIMETYPES) {
      expect(StorageTypeCatalog.extension(mimetype)).toMatch(/^[a-z0-9]+$/)
      expect(StorageTypeCatalog.signature(mimetype).length).toBeGreaterThan(0)
    }
  })

  it('a type outside the list is not recognized and has no signature', () => {
    expect(StorageTypeCatalog.isMimetype('image/png')).toBe(true)
    expect(StorageTypeCatalog.isMimetype('image/svg+xml')).toBe(false)
    expect(StorageTypeCatalog.isMimetype('toString')).toBe(false)
    expect(StorageTypeCatalog.signature('image/svg+xml')).toEqual([])
    expect(StorageTypeCatalog.signature('toString')).toEqual([])
  })

  it('the head read from the object covers the longest signature', () => {
    expect(STORAGE_SIGNATURE_BYTES).toBe(
      StorageTypeCatalog.signatureBytes({
        ...KIT_STORAGE_TYPES,
        ...PROJECT_STORAGE_TYPES,
      }),
    )
    expect(StorageTypeCatalog.signatureBytes(KIT_STORAGE_TYPES)).toBe(12)
    expect(
      StorageTypeCatalog.signatureBytes({
        'application/x-tar': {
          extension: 'tar',
          signature: [[{ offset: 257, bytes: [0x75, 0x73, 0x74, 0x61, 0x72] }]],
        },
      }),
    ).toBe(262)
  })
})

describe('StorageTypeCatalog.problems', () => {
  it("the project's types of this project bring their signature", () => {
    expect(StorageTypeCatalog.problems(PROJECT_STORAGE_TYPES)).toEqual([])
  })

  it("the kit's own types pass the rule the project's ones answer to", () => {
    expect(StorageTypeCatalog.problems(KIT_STORAGE_TYPES, {})).toEqual([])
  })

  it('a type with its family signature passes', () => {
    expect(
      StorageTypeCatalog.problems({
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
          ZIP,
        'application/msword': {
          extension: 'doc',
          signature: STORAGE_SIGNATURE_FAMILY.CFB,
        },
      }),
    ).toEqual([])
  })

  it('a type without a signature is refused', () => {
    expect(
      StorageTypeCatalog.problems({
        'text/csv': { extension: 'csv', signature: [] },
        'text/plain': { extension: 'txt', signature: [[]] },
        'application/x-one': {
          extension: 'one',
          signature: [[{ offset: 0, bytes: [] }]],
        },
        'application/x-short': {
          extension: 'sh0',
          signature: [[{ offset: 0, bytes: [0x23] }]],
        },
      }),
    ).toEqual([
      'text/csv: no signature',
      'text/plain: no signature',
      'application/x-one: no signature',
      'application/x-short: no signature',
    ])
  })

  it('a signature with a byte or an offset that is not one is refused', () => {
    expect(
      StorageTypeCatalog.problems({
        'application/x-a': {
          extension: 'a',
          signature: [[{ offset: 0, bytes: [0x50, 256] }]],
        },
        'application/x-b': {
          extension: 'b',
          signature: [[{ offset: -1, bytes: [0x50, 0x4b] }]],
        },
        'application/x-c': {
          extension: 'c',
          signature: [[{ offset: 0.5, bytes: [0x50, 0x4b] }]],
        },
      }),
    ).toEqual([
      'application/x-a: signature out of range',
      'application/x-b: signature out of range',
      'application/x-c: signature out of range',
    ])
  })

  it('an active type is refused even with a signature: the browser would run it', () => {
    const signature = STORAGE_SIGNATURE_FAMILY.ZIP

    expect(
      StorageTypeCatalog.problems({
        'image/svg+xml': { extension: 'svg', signature },
        'text/html': { extension: 'html', signature },
        'application/xhtml+xml': { extension: 'xhtml', signature },
        'application/xml': { extension: 'xml', signature },
        'text/javascript': { extension: 'js', signature },
      }),
    ).toEqual([
      'image/svg+xml: active type',
      'text/html: active type',
      'application/xhtml+xml: active type',
      'application/xml: active type',
      'text/javascript: active type',
    ])
  })

  it('a type the kit already has, a malformed name and a malformed extension are refused', () => {
    expect(
      StorageTypeCatalog.problems({
        'image/png': { extension: 'png', signature: ZIP.signature },
        'Application/ZIP': ZIP,
        zip: ZIP,
        'application/zip': { extension: '.zip', signature: ZIP.signature },
        'application/x-up': { extension: '../up', signature: ZIP.signature },
      }),
    ).toEqual([
      'image/png: already in the kit',
      'Application/ZIP: malformed mimetype',
      'zip: malformed mimetype',
      'application/zip: malformed extension',
      'application/x-up: malformed extension',
    ])
  })
})

describe('StorageTypeCatalog.assertValid', () => {
  it('the table the module builds passed it: the kit boots with its own types', () => {
    expect(() => {
      StorageTypeCatalog.assertValid(PROJECT_STORAGE_TYPES)
    }).not.toThrow()
  })

  it('an active type without a signature stops the boot, naming the file and each problem', () => {
    expect(() => {
      StorageTypeCatalog.assertValid({
        'image/svg+xml': { extension: 'svg', signature: [] },
        'application/x-short': {
          extension: 'sh0',
          signature: [[{ offset: 0, bytes: [0x23] }]],
        },
      })
    }).toThrow(
      'storage-mimetype.project.ts: image/svg+xml: active type; application/x-short: no signature',
    )
  })
})
