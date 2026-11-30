import { describe, expect, it } from 'vitest'

import { BrandLogo } from '#/lib/brand-logo'

describe('BrandLogo.parts', () => {
  it('without a logo, the mark is the symbol', () => {
    expect(BrandLogo.parts(undefined)).toEqual({ kind: 'symbol' })
  })

  it('one file is the same image in both themes', () => {
    expect(BrandLogo.parts('/logo.svg')).toEqual({
      kind: 'image',
      src: '/logo.svg',
    })
  })

  it('a light and a dark file are a pair', () => {
    expect(BrandLogo.parts({ light: '/l.svg', dark: '/d.svg' })).toEqual({
      kind: 'pair',
      light: '/l.svg',
      dark: '/d.svg',
    })
  })

  it('a monochrome file is a mask', () => {
    expect(BrandLogo.parts({ mask: '/mono.svg' })).toEqual({
      kind: 'mask',
      src: '/mono.svg',
    })
  })
})
