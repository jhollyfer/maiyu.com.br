import { describe, expect, it } from 'vitest'

import { Rule } from '@maiyu/shared'

import { SlugDraft } from './slug-draft'

describe('SlugDraft.from', () => {
  it('when the name has accents, capitals and symbols, gives the URL segment', () => {
    expect(SlugDraft.from('Cerâmica & Arte  do Norte!')).toBe(
      'ceramica-and-arte-do-norte',
    )
  })

  it('when the name is longer than the ceiling, cuts without a trailing hyphen', () => {
    const slug = SlugDraft.from(`${'a'.repeat(Rule.SLUG_MAX_LENGTH - 1)} b`)

    expect(slug.length).toBeLessThanOrEqual(Rule.SLUG_MAX_LENGTH)
    expect(slug.endsWith('-')).toBe(false)
  })

  it('what it gives passes the shared slug pattern', () => {
    expect(Rule.SLUG.test(SlugDraft.from('São Paulo / Centro'))).toBe(true)
  })
})

describe('SlugDraft.typed', () => {
  it('when the person types a separator, keeps one hyphen for the next letter', () => {
    expect(SlugDraft.typed('meu ')).toBe('meu-')
    expect(SlugDraft.typed('meu--')).toBe('meu-')
    expect(SlugDraft.typed('meu-slug')).toBe('meu-slug')
  })

  it('when nothing is left, gives the empty text', () => {
    expect(SlugDraft.typed('--')).toBe('')
  })
})
