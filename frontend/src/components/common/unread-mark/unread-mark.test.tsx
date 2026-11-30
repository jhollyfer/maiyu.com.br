// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { m } from '#/paraglide/messages'

import { UnreadMark } from './unread-mark'

afterEach(cleanup)

describe('UnreadMark', () => {
  it('when rendered, the dot is hidden and the screen reader reads "unread"', () => {
    const { container } = render(<UnreadMark />)

    expect(
      container
        .querySelector('[data-slot="unread-mark"]')
        ?.getAttribute('aria-hidden'),
    ).toBe('true')
    expect(screen.getByText(m.kit_unread())).toBeTruthy()
  })
})
