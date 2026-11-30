// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type * as Router from '@tanstack/react-router'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
