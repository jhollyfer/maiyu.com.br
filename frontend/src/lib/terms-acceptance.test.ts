import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { m } from '#/paraglide/messages'

import { TermsAcceptance } from './terms-acceptance'

const schema = TermsAcceptance.validator(z.object({ name: z.string() }))

describe('TermsAcceptance', () => {
  it('sem aceite, o validator recusa com a mensagem do kit', () => {
    const result = schema.safeParse({ name: 'Ana', accepted: false })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe(
      m.kit_terms_acceptance_required(),
    )
  })

  it('com aceite, o validator passa e mantém o schema da API', () => {
    expect(schema.safeParse({ name: 'Ana', accepted: true }).success).toBe(true)
    expect(schema.safeParse({ accepted: true }).success).toBe(false)
  })

  it('payload tira o aceite do corpo da API', () => {
    expect(TermsAcceptance.payload({ name: 'Ana', accepted: true })).toEqual({
      name: 'Ana',
    })
  })

  it('versioned troca o aceite pela versão aceita', () => {
    expect(
      TermsAcceptance.versioned({ name: 'Ana', accepted: true }, '2026-11-01'),
    ).toEqual({ name: 'Ana', termsVersion: '2026-11-01' })
  })
})
