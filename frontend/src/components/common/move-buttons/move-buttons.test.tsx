// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import { MoveButtons } from './move-buttons'

describe('MoveButtons', () => {
  it('when clicked, it moves one step each way and names the item in the label', () => {
    const onMove = vi.fn()
    render(<MoveButtons item="Pedido 12" index={1} count={3} onMove={onMove} />)

    fireEvent.click(screen.getByLabelText(m.kit_move_up({ item: 'Pedido 12' })))
    fireEvent.click(
      screen.getByLabelText(m.kit_move_down({ item: 'Pedido 12' })),
    )

    expect(onMove.mock.calls).toEqual([[-1], [1]])
  })

  it('at the edges, the button of that side is disabled', () => {
    render(
      <MoveButtons
        item="Pedido 12"
        index={0}
        count={1}
        axis="horizontal"
        onMove={vi.fn()}
      />,
    )

    const back = screen.getByLabelText(m.kit_move_left({ item: 'Pedido 12' }))
    const forward = screen.getByLabelText(
      m.kit_move_right({ item: 'Pedido 12' }),
    )
    expect(back.hasAttribute('disabled')).toBe(true)
    expect(forward.hasAttribute('disabled')).toBe(true)
  })

  it('the click does not reach the card that holds the buttons', () => {
    const onCard = vi.fn()
    render(
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- a stand-in for a clickable card
      <div onClick={onCard}>
        <MoveButtons item="Pedido 12" index={1} count={3} onMove={vi.fn()} />
      </div>,
    )

    fireEvent.click(screen.getByLabelText(m.kit_move_up({ item: 'Pedido 12' })))

    expect(onCard).not.toHaveBeenCalled()
  })
})
