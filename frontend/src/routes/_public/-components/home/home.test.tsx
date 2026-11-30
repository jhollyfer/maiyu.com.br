// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type * as Router from '@tanstack/react-router'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { projects } from '#/lib/projects'
import { SERVICES } from '#/lib/services'
import { TEAM } from '#/lib/team'
import { m } from '#/paraglide/messages'

import { Home } from './home'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useBlocker: vi.fn(),
  useLocation: () => '',
  useHydrated: () => true,
  Link: ({
    to,
    children,
    ...props
  }: Readonly<{ to: string; children: React.ReactNode }>) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}))

afterEach(cleanup)

function renderHome(): HTMLElement {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <Home />
    </QueryClientProvider>,
  ).container
}

/**
 * The home's order is the page's argument (`docs/DESIGN.md` §1): the promise and the services,
 * then the systems, how we work, who we are, the questions and the form.
 */
describe('Home', () => {
  it('draws the sections in the order the owner chose', () => {
    const container = renderHome()

    const sections = [...container.querySelectorAll('section[data-slot]')].map(
      (element) => element.getAttribute('data-slot'),
    )

    expect(sections).toEqual([
      'home-hero',
      'home-projects',
      'process-steps',
      'home-about',
      'faq-section',
      'contact-section',
    ])
  })

  it('has one tab per service, the MVP open, and one card per system', () => {
    const container = renderHome()

    expect(screen.getAllByRole('tab')).toHaveLength(SERVICES.length)
    expect(
      screen
        .getByRole('tab', { name: m.service_mvp_name() })
        .getAttribute('aria-selected'),
    ).toBe('true')
    expect(
      container.querySelectorAll('[data-slot="project-card"]'),
    ).toHaveLength(projects.length)
  })

  it('shows the whole team, and says "liderada por indígenas", never "empresa indígena"', () => {
    const container = renderHome()

    for (const member of TEAM)
      expect(container.textContent).toContain(member.name)
    expect(container.textContent).toContain('liderada por indígenas')
    expect(container.textContent).not.toMatch(
      /empresa indígena|equipe indígena/,
    )
  })

  it('has the real form, not the old "offline" notice', () => {
    const container = renderHome()

    expect(container.querySelector('[data-slot="contact-form"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="channels-notice"]')).toBeNull()
  })
})
