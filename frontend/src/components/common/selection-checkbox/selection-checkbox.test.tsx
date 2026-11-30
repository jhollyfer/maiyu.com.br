// @vitest-environment jsdom
import { fireEvent, render, renderHook, screen } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'

import { useIdSelection } from '#/hooks/use-id-selection'
import { m } from '#/paraglide/messages'

import { SelectionCheckbox, SelectionCheckboxAll } from './selection-checkbox'

const CARDS = [
  { id: 'a', title: 'Março' },
  { id: 'b', title: 'Abril' },
]

function Mosaic() {
  const selection = useIdSelection('page-1')

  return (
    <div>
      <SelectionCheckboxAll
        selection={selection}
        ids={CARDS.map((card) => card.id)}
      />
      <ul>
        {CARDS.map((card) => (
          <li key={card.id}>
            <SelectionCheckbox
              selection={selection}
              id={card.id}
              label={card.title}
            />
            {card.title}
          </li>
        ))}
      </ul>
      <output>{selection.count}</output>
    </div>
  )
}

describe('SelectionCheckbox', () => {
  it('picks the card by its name, without opening it', () => {
    // A listener above the React root: a click the box let through would reach it.
    const onOpen = vi.fn()
    document.body.addEventListener('click', onOpen)
    render(<Mosaic />)

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: m.kit_selection_select_item({ item: 'Março' }),
      }),
    )

    expect(screen.getByRole('status').textContent).toBe('1')
    expect(onOpen).not.toHaveBeenCalled()
    document.body.removeEventListener('click', onOpen)
  })

  it('"select all" shows the dash for some and picks every card on screen', () => {
    render(<Mosaic />)
    const all = screen.getByRole('checkbox', {
      name: m.kit_selection_select_all(),
    })

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: m.kit_selection_select_item({ item: 'Abril' }),
      }),
    )
    expect(all.getAttribute('aria-checked')).toBe('mixed')

    fireEvent.click(all)
    expect(screen.getByRole('status').textContent).toBe('2')
    expect(all.getAttribute('aria-checked')).toBe('true')
  })

  it('"select all" is disabled with nothing on screen', () => {
    const { result } = renderHook(() => useIdSelection('empty'))
    render(<SelectionCheckboxAll selection={result.current} ids={[]} />)

    expect(
      screen
        .getByRole('checkbox', { name: m.kit_selection_select_all() })
        .hasAttribute('data-disabled'),
    ).toBe(true)
  })

  it('has no axe violation', async () => {
    const { container } = render(<Mosaic />)

    expect((await axe.run(container)).violations).toEqual([])
  })
})
