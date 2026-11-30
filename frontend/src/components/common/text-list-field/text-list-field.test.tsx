// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TextListField } from './text-list-field'

afterEach(cleanup)

describe('TextListField', () => {
  it('when given items, it shows one per line', () => {
    render(
      <TextListField
        aria-label="Convidados"
        value={['Ana', 'Bia']}
        onValueChange={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('Convidados')).toHaveProperty(
      'value',
      'Ana\nBia',
    )
  })

  it('when the value is empty or missing, the field is empty', () => {
    const { rerender } = render(
      <TextListField
        aria-label="Convidados"
        value={null}
        onValueChange={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('Convidados')).toHaveProperty('value', '')

    rerender(
      <TextListField
        aria-label="Convidados"
        value={[]}
        onValueChange={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('Convidados')).toHaveProperty('value', '')
  })

  it('when the user types lines, blank ones are dropped and the rest trimmed', () => {
    const onValueChange = vi.fn()
    render(
      <TextListField
        aria-label="Convidados"
        value={[]}
        onValueChange={onValueChange}
      />,
    )

    fireEvent.change(screen.getByLabelText('Convidados'), {
      target: { value: '  Ana  \n\n Bia \n' },
    })

    expect(onValueChange).toHaveBeenLastCalledWith(['Ana', 'Bia'])
  })

  it('when the user is mid-edit with a blank line, the text is kept as typed', () => {
    render(
      <TextListField
        aria-label="Convidados"
        value={['Ana']}
        onValueChange={vi.fn()}
      />,
    )

    fireEvent.change(screen.getByLabelText('Convidados'), {
      target: { value: 'Ana\n' },
    })

    expect(screen.getByLabelText('Convidados')).toHaveProperty('value', 'Ana\n')
  })

  it('when the parent value changes to something new, the field follows it', () => {
    const { rerender } = render(
      <TextListField
        aria-label="Convidados"
        value={['Ana']}
        onValueChange={vi.fn()}
      />,
    )

    rerender(
      <TextListField
        aria-label="Convidados"
        value={['Caio', 'Dani']}
        onValueChange={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('Convidados')).toHaveProperty(
      'value',
      'Caio\nDani',
    )
  })
})
