// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Timer } from '#/components/common/timer/timer'

describe('Timer', () => {
  it('is a timer named by its label', () => {
    render(<Timer seconds={65} label="Tempo de preparo" />)

    expect(screen.getByRole('timer', { name: 'Tempo de preparo' })).toBeTruthy()
  })

  it.each([
    [0, '0:00', 'PT0S'],
    [9, '0:09', 'PT9S'],
    [65, '1:05', 'PT65S'],
    [3599, '59:59', 'PT3599S'],
    [3661, '1:01:01', 'PT3661S'],
    [-5, '0:00', 'PT0S'],
    [12.9, '0:12', 'PT12S'],
  ])('when seconds is %s, it reads %s', (seconds, text, dateTime) => {
    render(<Timer seconds={seconds} label="t" />)
    const timer = screen.getByRole('timer')

    expect(timer.textContent).toBe(text)
    expect(timer.getAttribute('dateTime')).toBe(dateTime)
  })

  it('does not read every tick: the implicit aria-live of a timer is off', () => {
    render(<Timer seconds={1} label="t" />)

    expect(screen.getByRole('timer').getAttribute('aria-live')).toBeNull()
  })
})
