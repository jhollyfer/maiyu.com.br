// @vitest-environment jsdom
import { zodResolver } from '@hookform/resolvers/zod'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { AppField } from '#/integrations/react-hook-form/app-field'
import { renderWithRouter } from '#/lib/render-with-router'
import { TermsAcceptance } from '#/lib/terms-acceptance'
import { m } from '#/paraglide/messages'

import { FieldCheckbox } from './field-checkbox'
import { FieldTermsAcceptance } from './field-terms-acceptance'

const schema = TermsAcceptance.validator(z.object({ name: z.string() }))

function Form({
  onValid,
}: {
  readonly onValid: (values: unknown) => void
}): React.JSX.Element {
  const form = useForm({
    defaultValues: { name: 'Ana', accepted: false },
    resolver: zodResolver(schema),
  })

  return (
    <form
      onSubmit={(event) => {
        void form.handleSubmit(onValid)(event)
      }}
    >
      <AppField name="accepted" control={form.control}>
        <FieldTermsAcceptance terms="/" privacy="/" version="v3" />
      </AppField>
      <button type="submit">Enviar</button>
    </form>
  )
}

function mount(onValid: (values: unknown) => void): void {
  renderWithRouter(
    [{ path: '/', component: () => <Form onValid={onValid} /> }],
    '/',
  )
}

describe('FieldTermsAcceptance', () => {
  it('cada link aparece uma vez, dentro do rótulo, e o nome do checkbox é a frase inteira', async () => {
    mount(vi.fn())

    const checkbox = await screen.findByRole('checkbox', {
      name: new RegExp(
        `${m.kit_terms_acceptance_prefix()} ${m.kit_terms_acceptance_terms()} ${m.kit_terms_acceptance_and()} ${m.kit_terms_acceptance_privacy()}`,
      ),
    })
    expect(checkbox).toBeTruthy()
    const terms = screen.getAllByRole('link', {
      name: m.kit_terms_acceptance_terms(),
    })
    const privacy = screen.getAllByRole('link', {
      name: m.kit_terms_acceptance_privacy(),
    })
    expect(terms).toHaveLength(1)
    expect(privacy).toHaveLength(1)
    expect(terms[0]?.getAttribute('href')).toBe('/')
    expect(privacy[0]?.getAttribute('href')).toBe('/')
    expect(screen.getAllByRole('link')).toHaveLength(2)
  })

  it('a marca de obrigatório fica na mesma linha do rótulo, no mesmo span', async () => {
    mount(vi.fn())

    const mark = (await screen.findByRole('checkbox'))
      .closest('[data-slot=field-checkbox]')
      ?.querySelector('[data-slot=field-required-mark]')
    expect(mark).toBeTruthy()
    const span = mark?.parentElement
    expect(span?.tagName).toBe('SPAN')
    expect(span?.querySelectorAll('a')).toHaveLength(2)
  })

  it('a versão aceita fica no data-terms-version', async () => {
    mount(vi.fn())

    await screen.findByRole('checkbox')
    expect(
      document
        .querySelector('[data-slot=terms-acceptance]')
        ?.getAttribute('data-terms-version'),
    ).toBe('v3')
  })

  it('sem aceite não envia e mostra a mensagem do kit; com aceite envia', async () => {
    const onValid = vi.fn()
    mount(onValid)

    fireEvent.click(await screen.findByRole('button', { name: 'Enviar' }))
    expect(
      await screen.findByText(m.kit_terms_acceptance_required()),
    ).toBeTruthy()
    expect(onValid).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => {
      expect(onValid).toHaveBeenCalledTimes(1)
    })
  })

  it('no HTML do servidor o checkbox já tem nome: aria-labelledby aponta ao rótulo com os links', () => {
    function Server(): React.JSX.Element {
      const form = useForm({ defaultValues: { accepted: false } })

      return (
        <AppField name="accepted" control={form.control}>
          <FieldCheckbox
            required
            label={
              <>
                Li e aceito os <a href="/terms">Termos</a>
              </>
            }
          />
        </AppField>
      )
    }
    const html = renderToString(<Server />)
    const id = /id="([^"]+)-label"/.exec(html)?.[1]

    expect(id).toBeTruthy()
    expect(html).toContain(`aria-labelledby="${id}-label"`)
    expect(html).toContain('<a href="/terms">Termos</a>')
  })
})
