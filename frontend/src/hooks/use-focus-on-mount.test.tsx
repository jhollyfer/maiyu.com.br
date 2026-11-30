// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'

import { useFocusOnMount } from './use-focus-on-mount'

function Editor({ editing }: { readonly editing: boolean }): React.JSX.Element {
  const focusRef = useFocusOnMount<HTMLInputElement>()
  const [count, setCount] = React.useState(0)
  return (
    <div>
      <button type="button" onClick={() => setCount(count + 1)}>
        Outro {count}
      </button>
      {editing && <input aria-label="Nome" ref={focusRef} />}
    </div>
  )
}

describe('useFocusOnMount', () => {
  it('focuses the field when it appears, not before', () => {
    const { rerender } = render(<Editor editing={false} />)
    expect(document.activeElement).toBe(document.body)
    rerender(<Editor editing />)
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'Nome' }),
    )
  })

  it('does not steal focus back on a re-render with the same field', () => {
    const { rerender } = render(<Editor editing />)
    const other = screen.getByRole('button')
    other.focus()
    rerender(<Editor editing />)
    expect(document.activeElement).toBe(other)
  })

  it('focuses again when the field remounts', () => {
    const { rerender } = render(<Editor editing />)
    rerender(<Editor editing={false} />)
    screen.getByRole('button').focus()
    rerender(<Editor editing />)
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'Nome' }),
    )
  })
})
