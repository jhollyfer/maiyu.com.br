import { describe, expect, it, vi } from 'vitest'

import { StorageDownload } from './storage-download'

vi.mock('#/integrations/tanstack-query/http', () => ({
  BASE_URL: 'https://api.example.com',
}))

describe('StorageDownload.href', () => {
  it('is the download route of the file on the public API root', () => {
    expect(StorageDownload.href('0b9f3c1e-6d2a-4f6b-9a51-2c7e8d4f1a33')).toBe(
      'https://api.example.com/storages/0b9f3c1e-6d2a-4f6b-9a51-2c7e8d4f1a33/download',
    )
  })

  it('keeps an id from walking out of its path segment', () => {
    expect(StorageDownload.href('../users?x=1#y')).toBe(
      'https://api.example.com/storages/..%2Fusers%3Fx%3D1%23y/download',
    )
  })
})
