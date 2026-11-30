import { Link } from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import type * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

import { FieldCheckbox } from './field-checkbox'

type FieldTermsAcceptanceProps = Readonly<{
  /** A página dos Termos de Uso do projeto: dado, não literal (a rota é do projeto). */
  terms: NonNullable<LinkProps['to']>
  /** A página da Política de Privacidade do projeto. */
  privacy: NonNullable<LinkProps['to']>
  /** A versão dos termos que a pessoa aceita; vai ao corpo da API por `TermsAcceptance.versioned`. */
  version: string
}>

// `cn` and not the `className` of `buttonVariants` (cva only concatenates): the link goes inline, in
// the middle of the sentence, so the button's height and padding have to go. It stays `inline-flex`:
// an `inline` box ignores `min-height`, and the label is not a `<p>`, so the touch-target audit counts
// the link (24 px, WCAG 2.5.8; `e2e/touch-targets.spec.ts`). `max-sm:min-h-6` replaces the button's
// 44 px on the phone, which would stretch a line of the sentence to 44 px.
const LINK_CLASS = cn(
  buttonVariants({ variant: 'link' }),
  'inline-flex h-auto min-h-6 items-center p-0 whitespace-normal max-sm:min-h-6',
)

/**
 * "Li e aceito os Termos de Uso e a Política de Privacidade": o campo obrigatório do cadastro
 * público (DECISIONS.md #838). Compõe `FieldCheckbox` e fica dentro de um `AppField` ligado a
 * `accepted` (`TermsAcceptance.validator` soma o campo e a mensagem). Os dois links aparecem uma
 * vez, dentro do próprio rótulo, que é o nome acessível do checkbox; a rota de cada um vem por prop
 * e abre na mesma aba. A versão aceita fica em `data-terms-version`, para o E2E e o suporte.
 *
 * Link é `Link` com `buttonVariants`, nunca `Button` com `render={<Link />}` (DECISIONS.md #440).
 */
export function FieldTermsAcceptance({
  terms,
  privacy,
  version,
}: FieldTermsAcceptanceProps): React.JSX.Element {
  return (
    <div data-slot="terms-acceptance" data-terms-version={version}>
      <FieldCheckbox
        required
        label={
          <>
            {m.kit_terms_acceptance_prefix()}{' '}
            <Link to={terms} className={LINK_CLASS}>
              {m.kit_terms_acceptance_terms()}
            </Link>{' '}
            {m.kit_terms_acceptance_and()}{' '}
            <Link to={privacy} className={LINK_CLASS}>
              {m.kit_terms_acceptance_privacy()}
            </Link>
          </>
        }
      />
    </div>
  )
}
