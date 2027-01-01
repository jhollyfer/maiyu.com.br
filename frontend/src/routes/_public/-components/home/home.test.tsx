// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type * as Router from '@tanstack/react-router'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { projects } from '#/lib/projects'
import { SERVICES } from '#/lib/services'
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

/** The carousel (embla) asks the window for `matchMedia` and the observers, which jsdom lacks. */
beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    },
  )
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    },
  )
})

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
 * then the featured system, the others, how we work, who we are, questions and the form.
 */
describe('Home', () => {
  it('names the carousel and its slides after the visible titles', () => {
    const container = renderHome()
    const carousel = container.querySelector('[data-slot="carousel"]')
    expect(carousel?.getAttribute('aria-labelledby')).toBe(
      carousel?.querySelector('h2')?.id,
    )
    const slides = container.querySelectorAll('[data-slot="carousel-item"]')
    expect(
      [...slides].map((slide) => slide.getAttribute('aria-label')),
    ).toEqual(projects.map((project) => project.title))
  })

  it('draws the sections in the order the owner chose', () => {
    const container = renderHome()

    const sections = [...container.querySelectorAll('section[data-slot]')].map(
      (element) => element.getAttribute('data-slot'),
    )

    expect(sections).toEqual([
      'home-hero',
      'home-carousel',
      'home-services',
      'home-featured',
      'home-projects',
      'process-steps',
      'home-about',
      'frequent-questions',
      'contact-section',
    ])
  })

  it('opens one question at a time by keyboard and keeps the form on the page', async () => {
    const user = userEvent.setup()
    const container = renderHome()
    const faq = within(screen.getByRole('region', { name: m.faq_title() }))
    expect(faq.getAllByRole('button', { expanded: false })).toHaveLength(3)
    const link = faq.getByRole('link', { name: m.faq_cta() })
    expect(link.getAttribute('href')).toBe('#contato')
    expect(container.querySelector('#contato form')).not.toBeNull()

    link.focus()
    await user.tab()
    const first = faq.getByRole('button', { name: m.faq_start_q() })
    expect(document.activeElement).toBe(first)
    await user.keyboard('{Enter}')
    expect(first.getAttribute('aria-expanded')).toBe('true')
    expect(
      faq.getByText(m.faq_start_a({ option: m.contact_type_unsure() })),
    ).toBeTruthy()

    await user.tab()
    await user.keyboard(' ')
    expect(first.getAttribute('aria-expanded')).toBe('false')
    expect(faq.getByRole('button', { expanded: true }).textContent).toBe(
      m.faq_existing_q(),
    )
    await user.keyboard('{Enter}')
    expect(faq.queryByRole('button', { expanded: true })).toBeNull()
  })

  it('links each name in the project strip to a unique case', () => {
    const container = renderHome()
    const strip = screen.getByRole('navigation', {
      name: m.portfolio_projects_title(),
    })
    for (const { title, slug } of projects) {
      const link = within(strip).getByRole('link', { name: title })
      expect(link.getAttribute('href')).toBe('#'.concat(slug))
      expect(container.querySelectorAll('#'.concat(slug))).toHaveLength(1)
    }
  })

  it('has one numbered item per service, each with a link, and one card per other system', () => {
    const container = renderHome()

    expect(
      container.querySelectorAll('[data-slot="service-item"]'),
    ).toHaveLength(SERVICES.length)
    expect(
      container.querySelectorAll('[data-slot="service-item"] a'),
    ).toHaveLength(SERVICES.length)
    expect(
      container.querySelectorAll('[data-slot="project-card"]'),
    ).toHaveLength(projects.length - 1)
    expect(
      container.querySelector('[data-slot="home-featured"]'),
    ).not.toBeNull()
  })

  it('says "liderada por pessoas da região", never "empresa indígena"', () => {
    const container = renderHome()

    expect(container.textContent).toContain('liderada por pessoas da região')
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
