// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  RatingScale,
  RatingStars,
  RatingStarsInput,
} from '#/components/common/rating-stars/rating-stars'
import type { RatingValue } from '#/components/common/rating-stars/rating-stars'
import { m } from '#/paraglide/messages'

afterEach(cleanup)

describe('RatingScale', () => {
  it('lights the stars up to the rounded value, never half a star', () => {
    expect(RatingScale.isLit(4, 3.6)).toBe(true)
    expect(RatingScale.isLit(4, 3.4)).toBe(false)
    expect(RatingScale.isLit(1, 0)).toBe(false)
  })

  it('accepts only a whole star of the scale', () => {
    expect(RatingScale.isValue(3)).toBe(true)
    expect(RatingScale.isValue(0)).toBe(false)
    expect(RatingScale.isValue(3.5)).toBe(false)
    expect(RatingScale.isValue('3')).toBe(false)
  })
})

describe('RatingStars', () => {
  it('is one image named by the number, not five icons', () => {
    const { container } = render(<RatingStars value={4.5} />)

    expect(
      screen.getByRole('img', {
        name: m.kit_rating_value({ value: '4,5', max: '5' }),
      }),
    ).toBeDefined()
    const icons = container.querySelectorAll('svg')
    expect(icons).toHaveLength(5)
    for (const icon of icons)
      expect(icon.getAttribute('aria-hidden')).toBe('true')
  })

  it('fills the stars up to the rounded value', () => {
    const { container } = render(<RatingStars value={3.6} />)

    // The weight is in the icon's drawing: four alike (filled) and the fifth different (outline).
    const icons = [...container.querySelectorAll('svg')]
    expect(icons[3]?.isEqualNode(icons[0] ?? null)).toBe(true)
    expect(icons[4]?.isEqualNode(icons[0] ?? null)).toBe(false)
  })
})

function ControlledInput({
  onValueChange,
}: Readonly<{
  onValueChange: (value: RatingValue) => void
}>): React.JSX.Element {
  const [value, setValue] = React.useState<RatingValue | null>(null)

  return (
    <RatingStarsInput
      aria-label="Sua nota"
      value={value}
      onValueChange={(next) => {
        setValue(next)
        onValueChange(next)
      }}
    />
  )
}

describe('RatingStarsInput', () => {
  it('is a radio group with one radio per star, each named by its number', () => {
    render(
      <RatingStarsInput
        aria-label="Sua nota"
        value={null}
        onValueChange={vi.fn()}
      />,
    )

    expect(screen.getByRole('radiogroup', { name: 'Sua nota' })).toBeDefined()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(5)
    expect(
      screen.getByRole('radio', {
        name: m.kit_rating_value({ value: '3', max: '5' }),
      }),
    ).toBeDefined()
  })

  it('chooses the star clicked and lights it up to there', async () => {
    const onValueChange = vi.fn()
    const { container } = render(
      <ControlledInput onValueChange={onValueChange} />,
    )

    await userEvent.click(
      screen.getByRole('radio', {
        name: m.kit_rating_value({ value: '3', max: '5' }),
      }),
    )

    expect(onValueChange).toHaveBeenLastCalledWith(3)
    const icons = [...container.querySelectorAll('svg')]
    expect(icons[2]?.isEqualNode(icons[0] ?? null)).toBe(true)
    expect(icons[3]?.isEqualNode(icons[0] ?? null)).toBe(false)
  })

  it('previews the rating under the pointer and goes back to the chosen one on leaving', async () => {
    const { container } = render(
      <RatingStarsInput
        aria-label="Sua nota"
        value={1}
        onValueChange={vi.fn()}
      />,
    )
    const icons = (): Element[] => [...container.querySelectorAll('svg')]
    const lit = icons()[0]

    await userEvent.hover(
      screen.getByRole('radio', {
        name: m.kit_rating_value({ value: '4', max: '5' }),
      }),
    )
    expect(icons()[3]?.isEqualNode(lit ?? null)).toBe(true)

    await userEvent.unhover(screen.getByRole('radiogroup'))
    expect(icons()[3]?.isEqualNode(lit ?? null)).toBe(false)
    expect(icons()[0]?.isEqualNode(lit ?? null)).toBe(true)
  })

  it('when the caller listens to the pointer leaving, both its handler and the reset run', async () => {
    const onPointerLeave = vi.fn()
    const { container } = render(
      <RatingStarsInput
        aria-label="Sua nota"
        value={1}
        onValueChange={vi.fn()}
        onPointerLeave={onPointerLeave}
      />,
    )
    const icons = (): Element[] => [...container.querySelectorAll('svg')]
    const lit = icons()[0]

    await userEvent.hover(
      screen.getByRole('radio', {
        name: m.kit_rating_value({ value: '4', max: '5' }),
      }),
    )
    await userEvent.unhover(screen.getByRole('radiogroup'))

    expect(onPointerLeave).toHaveBeenCalled()
    expect(icons()[3]?.isEqualNode(lit ?? null)).toBe(false)
  })

  it('moves between the values with the arrows', async () => {
    const onValueChange = vi.fn()
    render(<ControlledInput onValueChange={onValueChange} />)

    await userEvent.click(
      screen.getByRole('radio', {
        name: m.kit_rating_value({ value: '2', max: '5' }),
      }),
    )
    await userEvent.keyboard('{ArrowRight}')

    expect(onValueChange).toHaveBeenLastCalledWith(3)
  })

  it('passes axe, reading and choosing', async () => {
    const { container } = render(
      <>
        <RatingStars value={4} />
        <RatingStarsInput
          aria-label="Sua nota"
          value={2}
          onValueChange={vi.fn()}
        />
      </>,
    )

    expect((await axe.run(container)).violations).toEqual([])
  })
})
