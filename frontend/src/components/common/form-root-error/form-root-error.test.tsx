// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FormRootError } from './form-root-error'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('FormRootError', () => {
  it('draws nothing without a message', () => {
    const { container } = render(<FormRootError message={undefined} />)

    expect(container.firstChild).toBeNull()
  })

  it('shows the message as an alert and brings it into view', () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')

    render(<FormRootError message="O servidor não conseguiu concluir." />)

    expect(screen.getByRole('alert').textContent).toBe(
      'O servidor não conseguiu concluir.',
    )
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
  })

  it('scrolls again when the message changes, not when it stays', () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    const { rerender } = render(<FormRootError message="um" />)

    rerender(<FormRootError message="um" />)
    expect(scroll).toHaveBeenCalledTimes(1)

    rerender(<FormRootError message="dois" />)
    expect(scroll).toHaveBeenCalledTimes(2)
  })
})
