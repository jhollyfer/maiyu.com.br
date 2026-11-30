// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import { ChipList } from './chip-list'

const CHIPS = ['Esporte', 'Cultura', 'Saúde', 'Educação', 'Turismo'].map(
  (label) => ({ id: label, label }),
)

describe('ChipList', () => {
  it('shows the first chips and a "+K" named by how many are hidden', () => {
    render(<ChipList label="Categorias" chips={CHIPS} limit={2} />)

    const list = screen.getByRole('list', { name: 'Categorias' })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Esporte', 'Cultura'])
    expect(
      screen.getByRole('button', { name: m.kit_chip_list_more({ count: 3 }) })
        .textContent,
    ).toBe('+3')
  })

  it('opens the whole list from the "+K", without the click reaching the card', async () => {
    // A listener above the React root: a click the "+K" let through would reach it.
    const onOpenCard = vi.fn()
    document.body.addEventListener('click', onOpenCard)
    render(<ChipList label="Categorias" chips={CHIPS} limit={2} />)

    fireEvent.click(
      screen.getByRole('button', { name: m.kit_chip_list_more({ count: 3 }) }),
    )

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Turismo')).toBeTruthy()
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(5)
    expect(onOpenCard).not.toHaveBeenCalled()
    document.body.removeEventListener('click', onOpenCard)
  })

  it('shows every chip with no "+K" when they fit, and nothing when there is none', () => {
    const { container, rerender } = render(
      <ChipList label="Categorias" chips={CHIPS.slice(0, 2)} limit={2} />,
    )
    expect(screen.queryByRole('button')).toBeNull()

    rerender(<ChipList label="Categorias" chips={[]} />)
    expect(container.childElementCount).toBe(0)
  })

  it('has no axe violation', async () => {
    const { container } = render(
      <ChipList label="Categorias" chips={CHIPS} limit={2} />,
    )

    expect((await axe.run(container)).violations).toEqual([])
  })
})
