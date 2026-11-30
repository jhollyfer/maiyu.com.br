// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { FormShell } from '#/components/common/form-shell/form-shell'
import {
  FormShellCard,
  FormShellContent,
} from '#/components/common/form-shell/form-shell-content'
import {
  FormShellActions,
  FormShellBack,
  FormShellDiscard,
  FormShellHeader,
  FormShellSubmit,
  FormShellTitle,
} from '#/components/common/form-shell/form-shell-header'
import { m } from '#/paraglide/messages'

vi.mock('@tanstack/react-router', () => ({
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

function renderForm(
  isPending: boolean,
  onSubmit: React.ComponentProps<'form'>['onSubmit'] = undefined,
) {
  return render(
    <FormShell formId="turma" backTo="/health-check" isPending={isPending}>
      <FormShellHeader>
        <FormShellBack />
        <FormShellTitle>Nova turma</FormShellTitle>
        <FormShellActions>
          <FormShellDiscard />
          <FormShellSubmit />
        </FormShellActions>
      </FormShellHeader>
      <FormShellContent onSubmit={onSubmit}>
        <FormShellCard>
          <label>
            Nome
            <input name="name" />
          </label>
        </FormShellCard>
      </FormShellContent>
    </FormShell>,
  )
}

describe('FormShell', () => {
  it('when the arrow and Descartar are used, go back to the same destination', () => {
    renderForm(false)

    expect(
      screen.getByRole('link', { name: m.kit_back() }).getAttribute('href'),
    ).toBe('/health-check')
    expect(
      screen.getByRole('link', { name: m.kit_discard() }).getAttribute('href'),
    ).toBe('/health-check')
  })

  it('renders the title as the h1 and points Salvar at the shell form', () => {
    renderForm(false)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Nova turma' }),
    ).toBeTruthy()
    expect(
      screen.getByRole('button', { name: m.kit_save() }).getAttribute('form'),
    ).toBe('turma')
  })

  it('when the header Salvar is clicked, submits the scrolling form', async () => {
    const onSubmit = vi.fn((event: React.SyntheticEvent) => {
      event.preventDefault()
    })
    renderForm(false, onSubmit)

    await userEvent.click(screen.getByRole('button', { name: m.kit_save() }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('shows the form error that belongs to no field, inside the form (DECISIONS.md #851)', () => {
    const { container } = render(
      <FormShell
        formId="turma"
        backTo="/health-check"
        rootError="O servidor não conseguiu concluir."
      >
        <FormShellContent>
          <FormShellCard>
            <input name="name" />
          </FormShellCard>
        </FormShellContent>
      </FormShell>,
    )

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toBe('O servidor não conseguiu concluir.')
    expect(container.querySelector('form')?.contains(alert)).toBe(true)
  })

  it('has no alert while the form has no root error', () => {
    renderForm(false)

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('when the mutation is in flight, locks Salvar', () => {
    renderForm(true)

    expect(
      screen
        .getByRole('button', { name: new RegExp(m.kit_save()) })
        .hasAttribute('disabled'),
    ).toBe(true)
  })

  it('renders the form as post, so a native submit puts no field in the URL', () => {
    renderForm(false)

    expect(
      screen.getByRole('textbox', { name: 'Nome' }).closest('form')?.method,
    ).toBe('post')
  })

  it('on a phone the fixed bar takes the whole width, with border, background and safe area', () => {
    renderForm(false)

    const bar = document.querySelector('[data-slot="form-shell-actions"]')
    const classes = bar?.className.split(' ') ?? []

    expect(classes).toContain('max-sm:fixed')
    expect(classes).toContain('max-sm:inset-x-0')
    expect(classes).toContain('max-sm:w-full')
    expect(classes).toContain('max-sm:border-t')
    expect(classes).toContain('max-sm:bg-background')
    expect(classes).toContain(
      'max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]',
    )
  })

  it('inside the panel the form reserves room below the last field for the bar', () => {
    renderForm(false)

    const form = screen.getByRole('textbox', { name: 'Nome' }).closest('form')

    expect(form?.className.split(' ')).toContain(
      'max-sm:in-data-[slot=panel-shell]:pb-[calc(6rem+env(safe-area-inset-bottom))]',
    )
  })

  it('while the bar is mounted the body reserves its room, except in the panel, and gives it back', () => {
    const { unmount } = renderForm(false)
    const reserve =
      'max-sm:not-has-[[data-slot=panel-shell]]:pb-[calc(5rem+env(safe-area-inset-bottom))]'

    expect(document.body.classList.contains(reserve)).toBe(true)

    unmount()

    expect(document.body.classList.contains(reserve)).toBe(false)
  })

  it('has no axe violation', async () => {
    renderForm(false)

    const { violations } = await axe.run(document.body, {
      rules: { region: { enabled: false } },
    })

    expect(violations).toEqual([])
  })
})
