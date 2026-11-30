import { describe, expect, it } from 'vitest'

import {
  StoragesFilePublicResponse,
  StoragesFileShowResponse,
} from './files.response.js'

const FILE = {
  id: '0b9f3c1e-6d2a-4f6b-9a51-2c7e8d4f1a33',
  filename: '5f0c.png',
  originalName: 'foto.png',
  mimetype: 'image/png',
  size: 1024,
  path: 'acme/5f0c.png',
  status: 'UPLOADED',
  uploadId: null,
  partSize: null,
  createdAt: null,
  updatedAt: null,
  deletedAt: null,
  url: 'https://bucket.example/acme/5f0c.png?X-Amz-Signature=abc',
}

describe('StoragesFilePublicResponse', () => {
  it('has only what the visitor sees: id, name, type, size and the signed URL', () => {
    expect(Object.keys(StoragesFilePublicResponse.shape).toSorted()).toEqual([
      'id',
      'mimetype',
      'originalName',
      'size',
      'url',
    ])
  })

  it('parsing the staff record drops the key, the object name and the upload data', () => {
    expect(StoragesFileShowResponse.safeParse(FILE).success).toBe(true)

    expect(StoragesFilePublicResponse.parse(FILE)).toEqual({
      id: FILE.id,
      originalName: FILE.originalName,
      mimetype: FILE.mimetype,
      size: FILE.size,
      url: FILE.url,
    })
  })
})
