import { afterAll, describe, expect, it, vi } from 'vitest'

import { organizationJsonLd } from './structured-data'

// All examples share one origin. Set it before the static import reads env.ts,
// so loading the locale graph happens once, outside the first assertion.
vi.hoisted(() => {
  vi.stubEnv('VITE_SITE_URL', 'https://maiyu.com.br')
})

afterAll(() => {
  vi.unstubAllEnvs()
})

describe('organizationJsonLd', () => {
  it('publishes the phone number without the link prefix', () => {
    const data = organizationJsonLd('Consulting')

    expect(data.telephone).toBe('+5597984317149')
  })

  it('declares the triple border as the area served', () => {
    const data = organizationJsonLd('Consulting')

    expect(data.areaServed).toEqual([
      { '@type': 'Country', name: 'Brasil' },
      { '@type': 'Country', name: 'Peru' },
      { '@type': 'Country', name: 'Colombia' },
    ])
  })
})

describe('organization url', () => {
  it('is the home prefixed with the base language, never the root that redirects', () => {
    expect(organizationJsonLd('Consulting').url).toBe(
      'https://maiyu.com.br/pt-br',
    )
  })
})
