import { describe, expect, it } from 'vitest'

import { Rule } from '../validator.js'
import { SlugText } from './slug-text.js'

describe('SlugText.from', () => {
  it('when the name has accents, capitals and symbols, gives the URL segment', () => {
    expect(SlugText.from('Cerâmica & Arte  do Norte!')).toBe(
      'ceramica-and-arte-do-norte',
    )
  })

  it('when the name carries a NUL or a control byte, the byte becomes a separator', () => {
    expect(SlugText.from('loja\u0000um\u001fdois')).toBe('loja-um-dois')
  })

  it('when the name is longer than the ceiling, cuts without a trailing hyphen', () => {
    const slug = SlugText.from(`${'a'.repeat(Rule.SLUG_MAX_LENGTH - 1)} b`)

    expect(slug.length).toBeLessThanOrEqual(Rule.SLUG_MAX_LENGTH)
    expect(slug.endsWith('-')).toBe(false)
  })

  it('when a smaller ceiling is given, cuts at it', () => {
    expect(SlugText.from('padaria central', 8)).toBe('padaria')
  })

  it('when nothing is a letter or a digit, gives the empty text', () => {
    expect(SlugText.from('!!! ---')).toBe('')
  })

  it('what it gives passes the shared slug pattern', () => {
    expect(Rule.SLUG.test(SlugText.from('São Paulo / Centro'))).toBe(true)
  })
})
