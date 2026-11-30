// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'

import { DateRangePicker } from './date-picker'
import type { DateRangeValue } from './date-picker'

function Period({
  initial,
  onChange,
}: {
  readonly initial: DateRangeValue
  readonly onChange: (value: DateRangeValue) => void
}): React.JSX.Element {
  const [value, setValue] = useState(initial)

  return (
    <>
      <Label htmlFor="period">Período</Label>
      <DateRangePicker
        id="period"
        value={value}
        onValueChange={(next) => {
          setValue(next)
          onChange(next)
        }}
      />
    </>
  )
}

describe('DateRangePicker', () => {
  it('when both days are typed, the period goes out as the wire pair', () => {
    const onChange = vi.fn()
    render(<Period initial={{ from: '', to: '' }} onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Período'), {
      target: { value: '0107202631072026' },
    })

    expect(onChange).toHaveBeenLastCalledWith({
      from: '2026-07-01',
      to: '2026-07-31',
    })
    expect(screen.getByLabelText<HTMLInputElement>('Período').value).toBe(
      '01/07/2026 - 31/07/2026',
    )
  })

  it('one day typed and left becomes a one-day period on blur', () => {
    const onChange = vi.fn()
    render(<Period initial={{ from: '', to: '' }} onChange={onChange} />)
    const input = screen.getByLabelText('Período')

    fireEvent.change(input, { target: { value: '01072026' } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.blur(input)

    expect(onChange).toHaveBeenLastCalledWith({
      from: '2026-07-01',
      to: '2026-07-01',
    })
  })

  it('a blur without a change sends nothing', () => {
    const onChange = vi.fn()
    render(
      <Period
        initial={{ from: '2026-07-01', to: '2026-07-31' }}
        onChange={onChange}
      />,
    )

    fireEvent.blur(screen.getByLabelText('Período'))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('the clear button empties both days', () => {
    const onChange = vi.fn()
    render(
      <Period
        initial={{ from: '2026-07-01', to: '2026-07-31' }}
        onChange={onChange}
      />,
    )

    fireEvent.click(
      screen.getByRole('button', { name: m.kit_date_range_picker_clear() }),
    )

    expect(onChange).toHaveBeenLastCalledWith({ from: '', to: '' })
    expect(screen.getByLabelText<HTMLInputElement>('Período').value).toBe('')
  })
})
