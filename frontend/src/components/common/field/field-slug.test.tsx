// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { useForm, useWatch } from 'react-hook-form'
import { describe, expect, it } from 'vitest'

import { AppField } from '#/integrations/react-hook-form/app-field'

import { FieldSlug } from './field-slug'

type Values = { name: string; slug: string }

function Form({
  defaults,
  loaded,
}: {
  readonly defaults: Values
  /** A record that arrives after the mount, as `reset()` of an edit form does. */
  readonly loaded?: Values
}): React.JSX.Element {
  const form = useForm<Values>({ defaultValues: defaults })
  const name = useWatch({ control: form.control, name: 'name' })

  return (
    <form>
      <input aria-label="Nome" {...form.register('name')} />
      <AppField name="slug" control={form.control}>
        <FieldSlug label="Slug" follow={name} />
      </AppField>
      {loaded && (
        <button type="button" onClick={() => form.reset(loaded)}>
          Carregar
        </button>
      )}
    </form>
  )
}

describe('FieldSlug', () => {
  it('when born empty, follows the name until the person types in it', () => {
    render(<Form defaults={{ name: '', slug: '' }} />)
    const slug = screen.getByLabelText('Slug')

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Cerâmica do Norte' },
    })
    expect(slug).toHaveProperty('value', 'ceramica-do-norte')

    fireEvent.change(slug, { target: { value: 'Minha Loja ' } })
    expect(slug).toHaveProperty('value', 'minha-loja-')

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Outro nome' },
    })
    expect(slug).toHaveProperty('value', 'minha-loja-')
  })

  it('when the slug already exists (edit), a rename does not rewrite it', () => {
    render(<Form defaults={{ name: 'Loja', slug: 'loja-antiga' }} />)

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Loja Nova' },
    })

    expect(screen.getByLabelText('Slug')).toHaveProperty('value', 'loja-antiga')
  })

  it('when reset() brings the record after the mount, a rename does not rewrite its slug', () => {
    render(
      <Form
        defaults={{ name: '', slug: '' }}
        loaded={{ name: 'Loja', slug: 'loja-antiga' }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Carregar' }))
    expect(screen.getByLabelText('Slug')).toHaveProperty('value', 'loja-antiga')

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Loja Nova' },
    })
    expect(screen.getByLabelText('Slug')).toHaveProperty('value', 'loja-antiga')
  })
})
