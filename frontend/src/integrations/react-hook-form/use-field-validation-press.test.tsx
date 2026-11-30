// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import type { Resolver, ResolverResult } from 'react-hook-form'
import { describe, expect, it } from 'vitest'

import { FieldText } from '#/components/common/field/field-text'
import { AppField } from '#/integrations/react-hook-form/app-field'

type Values = { name: string }

function required(values: Values): ResolverResult<Values> {
  if (values.name) return { values, errors: {} }

  return {
    values: {},
    errors: { name: { type: 'required', message: 'Informe' } },
  }
}

const REQUIRED: Resolver<Values> = (values) => required(values)

function Form(): React.JSX.Element {
  const form = useForm<Values>({
    resolver: REQUIRED,
    mode: 'onTouched',
    defaultValues: { name: '' },
  })

  return (
    <AppField name="name" control={form.control}>
      <FieldText label="Nome" />
    </AppField>
  )
}

/**
 * Pressing the next control blurs the field on the `mousedown`; the error that appears pushes that
 * control away before the `mouseup`, and the browser sends no `click` (the terms checkbox of the
 * delivery sign-up did not respond, DECISIONS.md #851). The blur validation waits for the release.
 */
describe('useFieldValidation: blur while a pointer is held', () => {
  it('validates at once on a keyboard blur', async () => {
    render(<Form />)
    const input = screen.getByLabelText('Nome')

    input.focus()
    fireEvent.blur(input)

    expect(await screen.findByText('Informe')).toBeDefined()
  })

  it('keeps the error out of the layout until the pointer is released', async () => {
    render(<Form />)
    const input = screen.getByLabelText('Nome')
    input.focus()

    window.dispatchEvent(new Event('pointerdown'))
    fireEvent.blur(input)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })

    expect(screen.queryByText('Informe')).toBeNull()

    window.dispatchEvent(new Event('pointerup'))

    await waitFor(() => {
      expect(screen.getByText('Informe')).toBeDefined()
    })
  })
})
