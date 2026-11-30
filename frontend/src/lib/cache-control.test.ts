import { describe, expect, it } from 'vitest'

import {
  PRIVATE_CACHE_CONTROL,
  applyDefaultCacheControl,
} from './cache-control'

describe('applyDefaultCacheControl', () => {
  it('a response without Cache-Control becomes private, no-store', () => {
    const headers = new Headers({ 'Content-Type': 'text/html' })

    applyDefaultCacheControl(headers)

    expect(headers.get('Cache-Control')).toBe(PRIVATE_CACHE_CONTROL)
  })

  it('a route that set its own header (robots, sitemap) keeps it', () => {
    const headers = new Headers({ 'Cache-Control': 'public, max-age=3600' })

    applyDefaultCacheControl(headers)

    expect(headers.get('Cache-Control')).toBe('public, max-age=3600')
  })
})
