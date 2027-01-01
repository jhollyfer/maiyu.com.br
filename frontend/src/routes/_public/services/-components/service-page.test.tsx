// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type * as Router from '@tanstack/react-router'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import { ServicePage } from './service-page'

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useBlocker: vi.fn(),
}))

afterEach(cleanup)

it('starts each service with its own closed question when the slug changes', async () => {
  const user = userEvent.setup()
  const client = new QueryClient()
  const page = (slug: string) => (
    <QueryClientProvider client={client}>
      <ServicePage slug={slug} />
    </QueryClientProvider>
  )
  const { rerender } = render(page('mvp'))
  for (const [slug, question, answer] of [
    ['mvp', m.faq_mvp_q(), m.faq_mvp_a()],
    ['apps', m.faq_app_q(), m.faq_app_a()],
    ['custom-systems', m.faq_custom_q(), m.faq_custom_a()],
    ['integrations', m.faq_integration_q(), m.faq_integration_a()],
    ['hosting', m.faq_hosting_q(), m.faq_hosting_a()],
    ['ai', m.faq_ai_q(), m.faq_ai_a()],
  ] as const) {
    rerender(page(slug))
    const faq = within(screen.getByRole('region', { name: m.faq_title() }))
    expect(faq.getAllByRole('button', { expanded: false })).toHaveLength(3)
    await user.click(faq.getByRole('button', { name: question }))
    expect(faq.getByText(answer)).toBeTruthy()
  }
})
