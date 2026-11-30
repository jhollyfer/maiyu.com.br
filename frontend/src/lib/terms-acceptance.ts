import * as z from 'zod'

import { m } from '#/paraglide/messages'

/** O que todo formulário de cadastro público carrega: o aceite é do formulário, a API não o recebe. */
export type TermsAcceptanceValues = Readonly<{ accepted: boolean }>

/**
 * O aceite dos Termos de Uso e da Política de Privacidade no cadastro público (DECISIONS.md #838).
 * O campo é `FieldTermsAcceptance`, ligado a `accepted`; esta classe é a regra dele: o validator
 * soma o aceite ao schema da API (um resolver só) e o payload tira `accepted` do que vai à API.
 * Projeto cuja API guarda a versão aceita usa `versioned`, que troca `accepted` por `termsVersion`.
 */
export class TermsAcceptance {
  private static readonly acceptance = z.object({
    accepted: z.boolean().refine((accepted) => accepted, {
      error: () => m.kit_terms_acceptance_required(),
    }),
  })

  /** O validator da API mais o aceite obrigatório. */
  static validator<TSchema extends z.ZodType>(schema: TSchema) {
    return z.intersection(schema, TermsAcceptance.acceptance)
  }

  /** O corpo que vai à API quando ela não guarda o aceite: os valores sem `accepted`. */
  static payload<TValues extends TermsAcceptanceValues>(
    values: TValues,
  ): Omit<TValues, 'accepted'> {
    const { accepted, ...payload } = values
    // O aceite fica no formulário: lê-lo é o que o tira do resto.
    void accepted

    return payload
  }

  /** O corpo que vai à API quando ela guarda a versão: `accepted` sai e `termsVersion` entra. */
  static versioned<TValues extends TermsAcceptanceValues>(
    values: TValues,
    version: string,
  ): Omit<TValues, 'accepted'> & Readonly<{ termsVersion: string }> {
    return { ...TermsAcceptance.payload(values), termsVersion: version }
  }
}
