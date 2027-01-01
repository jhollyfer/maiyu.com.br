// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type * as Router from '@tanstack/react-router'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import { Contact } from './contact'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useBlocker: vi.fn(),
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

/**
 * Contact has the real form (`docs/DECISIONS.md` #17, revised by the owner) beside the channels,
 * and no longer the "offline" notice.
 */
describe('Contact', () => {
  it('keeps the draft while reading how to fill in the budget', async () => {
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Contact />
      </QueryClientProvider>,
    )
    const draft = 'Projeto de teste'
    await user.type(screen.getByLabelText(/^Mensagem/), draft)
    await user.click(screen.getByRole('button', { name: m.faq_budget_q() }))
    expect(
      screen.getByText(m.faq_budget_a({ option: m.contact_budget_unsure() })),
    ).toBeTruthy()
    const link = screen.getByRole('link', { name: m.faq_cta() })
    expect(link.getAttribute('href')).toBe('#contato')
    const initialUrl = window.location.href
    const historyLength = window.history.length
    try {
      link.focus()
      await user.keyboard('{Enter}')
      expect(window.location.hash).toBe('#contato')
      expect(window.history.length).toBe(historyLength)
      expect(document.activeElement).toBe(
        screen.getByDisplayValue(draft).closest('#contato'),
      )
    } finally {
      window.history.replaceState(window.history.state, '', initialUrl)
    }
  })

  it('when rendered, it shows the form and not the old notice', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <Contact />
      </QueryClientProvider>,
    )

    expect(container.querySelector('[data-slot="contact-form"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="channels-notice"]')).toBeNull()
  })
})
