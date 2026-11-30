// @vitest-environment jsdom

import { render, screen } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import {
  NotFoundPage,
  NotFoundPageActions,
  NotFoundPageDescription,
  NotFoundPageTitle,
} from '#/components/common/route-status/not-found-page'
import { m } from '#/paraglide/messages'

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    children,
  }: Readonly<{ to: string; children: React.ReactNode }>) => (
    <a href={to}>{children}</a>
  ),
}))

describe('NotFoundPage', () => {
  it('without children, writes the generic 404 with the exit to the start', () => {
    render(<NotFoundPage />)

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: m.kit_not_found_title(),
      }),
    ).toBeTruthy()
    expect(screen.getByText('404')).toBeTruthy()
    expect(
      screen
        .getByRole('link', { name: m.kit_back_home() })
        .getAttribute('href'),
    ).toBe('/')
  })

  it('writes the code as small muted text, without italic or effect weight', () => {
    render(<NotFoundPage />)

    const code = screen.getByText('404')
    expect(code.className).toContain('text-muted-foreground')
    expect(code.className).toContain('text-supporting')
    expect(code.className).not.toMatch(
      /italic|font-(bold|extrabold|black)|text-(2xl|3xl|4xl)/,
    )
  })

  it('homeTo changes the destination of the default exit', () => {
    render(<NotFoundPage homeTo="/benjamin-constant" />)

    expect(
      screen
        .getByRole('link', { name: m.kit_back_home() })
        .getAttribute('href'),
    ).toBe('/benjamin-constant')
  })

  it('homeLabel swaps the label of the default exit', () => {
    render(<NotFoundPage homeTo="/c" homeLabel="Voltar à cidade" />)

    expect(
      screen
        .getByRole('link', { name: 'Voltar à cidade' })
        .getAttribute('href'),
    ).toBe('/c')
  })

  it('when the error boundary uses it, swaps the code', () => {
    render(<NotFoundPage code="500" />)

    expect(screen.getByText('500')).toBeTruthy()
    expect(screen.queryByText('404')).toBeNull()
  })

  it('when a screen knows what is missing, swaps the parts and keeps the rest', () => {
    render(
      <NotFoundPage>
        <NotFoundPageTitle>Turma não encontrada</NotFoundPageTitle>
        <NotFoundPageDescription>Confira o link.</NotFoundPageDescription>
      </NotFoundPage>,
    )

    expect(
      screen.getByRole('heading', { name: 'Turma não encontrada' }),
    ).toBeTruthy()
    expect(screen.getByText('Confira o link.')).toBeTruthy()
  })

  it('keeps the actions loose in a group and drops them when there is none', () => {
    const { container, rerender } = render(
      <NotFoundPageActions>
        <button type="button">Tentar de novo</button>
      </NotFoundPageActions>,
    )

    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()

    rerender(<NotFoundPageActions>{null}</NotFoundPageActions>)

    expect(
      container.querySelector('[data-slot="not-found-page-actions"]'),
    ).toBeNull()
  })
})
