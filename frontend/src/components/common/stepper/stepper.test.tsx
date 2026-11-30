// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import { Stepper } from './stepper'

const STEPS = [
  { id: 'store', label: 'Loja' },
  { id: 'pix', label: 'Pix' },
  { id: 'menu', label: 'Cardápio' },
]

describe('Stepper', () => {
  it('marks the steps before as done, the current one as the step, and says the state in words', () => {
    render(<Stepper label="Etapas" steps={STEPS} current="pix" />)

    const nav = screen.getByRole('navigation', { name: 'Etapas' })
    const items = nav.querySelectorAll('li')
    expect(items[0]?.getAttribute('data-state')).toBe('done')
    expect(items[1]?.getAttribute('aria-current')).toBe('step')
    expect(items[2]?.getAttribute('data-state')).toBe('upcoming')
    expect(
      screen.getByText(
        m.kit_stepper_step({
          position: 2,
          total: 3,
          label: 'Pix',
          state: m.kit_stepper_current(),
        }),
      ),
    ).toBeTruthy()
  })
})

describe('Stepper, navigation', () => {
  it('turns the done steps into buttons and keeps the current and the ones ahead as text', async () => {
    const onNavigate = vi.fn()
    render(
      <Stepper
        label="Etapas"
        steps={STEPS}
        current="pix"
        onNavigate={onNavigate}
      />,
    )

    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(1)
    await userEvent.click(
      screen.getByRole('button', {
        name: m.kit_stepper_step({
          position: 1,
          total: 3,
          label: 'Loja',
          state: m.kit_stepper_done(),
        }),
      }),
    )
    expect(onNavigate).toHaveBeenCalledWith('store')
    expect(
      screen
        .getByRole('navigation')
        .querySelector('[aria-current="step"]')
        ?.querySelector('button'),
    ).toBeNull()
  })

  it('follows isReachable, also for a step ahead', () => {
    render(
      <Stepper
        label="Etapas"
        steps={STEPS}
        current="store"
        onNavigate={vi.fn()}
        isReachable={(step) => step.id === 'menu'}
      />,
    )

    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(
      screen.getByRole('button').closest('li')?.getAttribute('data-state'),
    ).toBe('upcoming')
  })

  it('without onNavigate, has no button at all', () => {
    render(<Stepper label="Etapas" steps={STEPS} current="menu" />)

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('has no axe violation with navigation', async () => {
    const { container } = render(
      <Stepper
        label="Etapas"
        steps={STEPS}
        current="menu"
        onNavigate={vi.fn()}
      />,
    )

    expect((await axe.run(container)).violations).toEqual([])
  })
})
