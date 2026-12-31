// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'

import { m } from '#/paraglide/messages'

import { StageGuide } from './stage-guide'

afterEach(cleanup)

it('shows the selected project stage and points to the form', async () => {
  const user = userEvent.setup()
  render(<StageGuide />)
  const idea = screen.getByRole('tab', { name: m.contact_stage_idea() })
  expect(idea.getAttribute('aria-selected')).toBe('true')
  expect(screen.getByText(m.stage_idea_guide())).toBeTruthy()

  await user.click(
    screen.getByRole('tab', { name: m.contact_stage_existing_system() }),
  )
  expect(screen.getByText(m.stage_existing_guide())).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: m.home_service_cta() })
      .getAttribute('href'),
  ).toBe('#contato')
  expect(idea.getAttribute('aria-selected')).toBe('false')
})
