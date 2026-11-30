// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import type { FieldErrors } from 'react-hook-form'
import { describe, expect, it } from 'vitest'

import { AppField } from '#/integrations/react-hook-form/app-field'

import type { FieldSelectItem } from './field-select'
import { FieldSelect } from './field-select'

type Values = { status?: string | null }

const items: ReadonlyArray<FieldSelectItem> = [
  { value: 'ACTIVE', label: 'Ativo' },
  { value: 'INACTIVE', label: 'Inativo' },
]

function Form({
  status,
  required,
  error,
}: {
  readonly status?: string | null
  readonly required?: boolean
  readonly error?: string
}): React.JSX.Element {
  // The server (or the validator) flagged the field: the same path `applyMutationError` uses.
  let errors: FieldErrors<Values> | undefined
  if (error) errors = { status: { type: 'server', message: error } }

  const form = useForm<Values>({ defaultValues: { status }, errors })
  return (
    <AppField name="status" control={form.control}>
      <FieldSelect
        slot="field-status"
        label="Situação"
        placeholder="Escolha"
        items={items}
        required={required}
      />
    </AppField>
  )
}

describe('FieldSelect', () => {
  it('prints the item label in the trigger, not the raw value', () => {
    render(<Form status="INACTIVE" />)

    const trigger = screen.getByLabelText(/Situação/)
    expect(trigger.textContent).toContain('Inativo')
    expect(trigger.textContent).not.toContain('INACTIVE')
  })

  it.each([undefined, null])(
    'with no value (%s) shows the placeholder, never the word "undefined"',
    (status) => {
      render(<Form status={status} />)

      const trigger = screen.getByLabelText(/Situação/)
      expect(trigger.textContent).toContain('Escolha')
      expect(trigger.textContent).not.toContain('undefined')
      expect(trigger.textContent).not.toContain('null')
    },
  )

  it('marks the trigger and the label when required', () => {
    render(<Form status="" required />)

    expect(
      screen.getByLabelText(/Situação/).getAttribute('aria-required'),
    ).toBe('true')
    expect(
      document.querySelector('[data-slot="field-required-mark"]'),
    ).not.toBeNull()
    expect(screen.getByText('Escolha')).toBeDefined()
  })

  it('signals the error on the trigger itself, not only in the text below (delivery audit, DECISIONS.md #851)', () => {
    render(<Form status="" required error="Escolha uma situação" />)

    const trigger = screen.getByLabelText(/Situação/)
    expect(trigger.getAttribute('aria-invalid')).toBe('true')
    const message = screen.getByText('Escolha uma situação')
    expect(trigger.getAttribute('aria-describedby')).toBe(message.id)
  })

  it('is not invalid without an error', () => {
    render(<Form status="" required />)

    expect(screen.getByLabelText(/Situação/).getAttribute('aria-invalid')).toBe(
      'false',
    )
  })

  it('leaves the mark and aria-required out when optional', () => {
    render(<Form status="" />)

    expect(
      screen.getByLabelText(/Situação/).hasAttribute('aria-required'),
    ).toBe(false)
    expect(
      document.querySelector('[data-slot="field-required-mark"]'),
    ).toBeNull()
  })
})
