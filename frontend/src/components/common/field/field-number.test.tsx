// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useForm, useWatch } from 'react-hook-form'
import type { Resolver, ResolverResult } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import { AppField } from '#/integrations/react-hook-form/app-field'

import { FieldNumber } from './field-number'

type FieldNumberKind = React.ComponentProps<typeof FieldNumber>['kind']

type Values = { quantity: number | null; name: string }

const resolver: Resolver<Values> = async (
  values,
): Promise<ResolverResult<Values>> => {
  if (values.quantity !== null && values.quantity > 0)
    return { values, errors: {} }

  return {
    values: {},
    errors: { quantity: { type: 'invalid', message: 'Quantidade inválida' } },
  }
}

function Form({
  onValid,
}: {
  readonly onValid: (values: Values) => void
}): React.JSX.Element {
  const form = useForm<Values>({
    defaultValues: { quantity: null, name: '' },
    resolver,
    shouldFocusError: true,
  })

  return (
    <form
      onSubmit={(event) => {
        void form.handleSubmit(onValid)(event)
      }}
    >
      <input aria-label="Nome" {...form.register('name')} />
      <AppField name="quantity" control={form.control}>
        <FieldNumber label="Quantidade" locale="pt-BR" />
      </AppField>
      <button type="submit">Enviar</button>
    </form>
  )
}

describe('FieldNumber', () => {
  it('guarda número, não texto', async () => {
    const onValid = vi.fn()
    render(<Form onValid={onValid} />)

    fireEvent.change(screen.getByLabelText('Quantidade'), {
      target: { value: '12' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))

    await waitFor(() => {
      expect(onValid).toHaveBeenCalled()
    })
    expect(onValid.mock.calls[0]?.[0]).toMatchObject({ quantity: 12 })
  })

  it('o submit inválido foca o input e liga o erro: o ref do Controller chega ao input', async () => {
    const onValid = vi.fn()
    render(<Form onValid={onValid} />)
    const input = screen.getByLabelText('Quantidade')

    screen.getByLabelText('Nome').focus()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))

    await waitFor(() => {
      expect(document.activeElement).toBe(input)
    })
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const describedBy = String(input.getAttribute('aria-describedby'))
    expect(describedBy).toMatch(/-quantity-error$/)
    expect(document.getElementById(describedBy)).not.toBeNull()
    expect(onValid).not.toHaveBeenCalled()
  })
})

function Echo({
  kind,
  min,
  max,
}: {
  readonly kind?: FieldNumberKind
  readonly min?: number
  readonly max?: number
}): React.JSX.Element {
  const form = useForm<{ amount: number | null }>({
    defaultValues: { amount: null },
  })
  const amount = useWatch({ control: form.control, name: 'amount' })

  return (
    <>
      <AppField name="amount" control={form.control}>
        <FieldNumber
          label="Valor"
          locale="pt-BR"
          kind={kind}
          min={min}
          max={max}
        />
      </AppField>
      <output data-testid="value">{String(amount)}</output>
      <button type="button">Fora</button>
    </>
  )
}

/** Types, leaves the field (the moment Base UI used to clamp) and reads the form value. */
function typeAndBlur(text: string): { input: HTMLInputElement; value: string } {
  const input = screen.getByLabelText<HTMLInputElement>('Valor')
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: text } })
  fireEvent.blur(input)

  return { input, value: screen.getByTestId('value').textContent }
}

describe('FieldNumber não reescreve o que foi digitado', () => {
  it.each([
    { text: '0', min: 1, max: undefined, value: '0' },
    { text: '-5', min: 1, max: undefined, value: '-5' },
    { text: '10001', min: 0, max: 10_000, value: '10001' },
    { text: '1.5', min: undefined, max: undefined, value: '1.5' },
    { text: '1,5', min: undefined, max: undefined, value: '1.5' },
  ])(
    'inteiro: "$text" com min $min e max $max chega como $value',
    ({ text, min, max, value }) => {
      render(<Echo min={min} max={max} />)
      const result = typeAndBlur(text)

      expect(result.value).toBe(value)
      expect(result.input.value).toBe(text.replace('.', ','))
    },
  )

  it.each([
    { text: '1,5', value: '1.5' },
    { text: '1.5', value: '1.5' },
    { text: '0,125', value: '0.125' },
    { text: '12,3456', value: '12.3456' },
  ])('decimal em pt-BR: "$text" chega como $value', ({ text, value }) => {
    render(<Echo kind="decimal" />)

    expect(typeAndBlur(text).value).toBe(value)
  })

  it.each([
    { text: '12,34', value: '12.34' },
    { text: '12.34', value: '12.34' },
    { text: '10,555', value: '10.555' },
    { text: '0', value: '0' },
  ])('moeda: "$text" chega como $value, sem arredondar', ({ text, value }) => {
    render(<Echo kind="currency" min={1} />)

    expect(typeAndBlur(text).value).toBe(value)
  })

  it('o mesmo valor volta ao campo depois do blur, sem perder dígito', () => {
    render(<Echo kind="decimal" />)
    const { input } = typeAndBlur('1.2345')

    expect(input.value).toBe('1,2345')
  })
})
