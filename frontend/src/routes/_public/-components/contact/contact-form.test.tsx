// @vitest-environment jsdom
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { MutationProps } from '#/integrations/tanstack-query/http'
import { m } from '#/paraglide/messages'
import type {
  ContactProjectType,
  StorefrontContactCreatePayload,
  StorefrontContactCreateResponse,
} from '@maiyu/shared'

import { ContactForm } from './contact-form'

const posted = vi.fn<(body: unknown) => void>()

vi.mock('@tanstack/react-router', () => ({ useBlocker: vi.fn() }))
// The transport is not the subject: the hook keeps its shape and records the body it would post.
vi.mock('#/integrations/tanstack-query/mutations/contacts', () => ({
  useStorefrontContactCreateMutation: (
    options?: MutationProps<
      StorefrontContactCreateResponse,
      StorefrontContactCreatePayload
    >,
  ) =>
    useMutation({
      ...options,
      mutationFn: (body: StorefrontContactCreatePayload) => {
        posted(body)
        return Promise.resolve({
          id: '00000000-0000-4000-8000-000000000001',
          createdAt: '2026-11-30T12:00:00.000Z',
        })
      },
    }),
}))

beforeEach(() => posted.mockReset())
afterEach(cleanup)

function renderForm(projectType?: ContactProjectType): void {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ContactForm projectType={projectType} />
    </QueryClientProvider>,
  )
}

async function pick(label: string, option: string): Promise<void> {
  const user = userEvent.setup()
  await user.click(
    screen.getByRole('combobox', { name: new RegExp('^'.concat(label)) }),
  )
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('ContactForm', () => {
  it('when sent empty, it marks the required fields and posts nothing', async () => {
    const user = userEvent.setup()
    renderForm()

    await user.click(
      screen.getByRole('button', { name: m.contact_form_submit() }),
    )

    expect(await screen.findAllByRole('alert')).not.toHaveLength(0)
    expect(posted).not.toHaveBeenCalled()
  })

  it('when a service page marks the type, the form sends it with the page language', async () => {
    const user = userEvent.setup()
    renderForm('mvp')

    await user.type(screen.getByLabelText(/^Nome/), 'Ana Souza')
    await user.type(screen.getByLabelText(/^E-mail/), 'ana@exemplo.com')
    await user.type(screen.getByLabelText(/^Telefone/), '+51 965 123 456')
    await pick(m.contact_form_stage(), m.contact_stage_idea())
    await pick(m.contact_form_budget(), m.contact_budget_unsure())
    await user.type(
      screen.getByLabelText(/^Mensagem/),
      'Queremos testar a ideia com a comunidade.',
    )
    await user.click(
      screen.getByRole('button', { name: m.contact_form_submit() }),
    )

    await waitFor(() => expect(posted).toHaveBeenCalledOnce())
    expect(posted.mock.calls[0]?.[0]).toMatchObject({
      name: 'Ana Souza',
      email: 'ana@exemplo.com',
      phone: '+51 965 123 456',
      projectType: 'mvp',
      stage: 'idea',
      budget: 'unsure',
      locale: 'pt-BR',
    })
    expect(await screen.findByText(m.contact_form_sent_title())).not.toBeNull()
  })

  it('keeps the honeypot out of reach: inside an inert block, never focusable', () => {
    renderForm()

    const honeypot = document.querySelector('[data-slot="contact-website"]')

    expect(honeypot?.closest('[inert]')).not.toBeNull()
  })
})
