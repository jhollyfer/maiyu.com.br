import { afterEach, describe, expect, it, vi } from 'vitest'

import { uuid } from './uuid'

const V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('uuid', () => {
  it('outside a secure context (plain http), it still makes a v4 from getRandomValues', () => {
    vi.stubGlobal('isSecureContext', false)
    const randomUUID = vi.spyOn(globalThis.crypto, 'randomUUID')

    const first = uuid()

    expect(first).toMatch(V4)
    expect(uuid()).not.toBe(first)
    expect(randomUUID).not.toHaveBeenCalled()
  })

  it('in a secure context, it uses randomUUID', () => {
    vi.stubGlobal('isSecureContext', true)

    expect(uuid()).toMatch(V4)
  })
})
