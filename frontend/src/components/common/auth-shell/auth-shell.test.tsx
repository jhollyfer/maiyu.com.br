// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react'
import type * as React from 'react'
import { expect, test } from 'vitest'

import { m } from '#/paraglide/messages'

import {
  AuthShell,
  AuthShellAside,
  AuthShellContent,
  AuthShellDescription,
  AuthShellHeader,
  AuthShellTitle,
} from './auth-shell'

test('a tela de sessão é a página: um main, o h1 da tela e o crédito da casa', () => {
  render(
    <AuthShell>
      <AuthShellHeader>
        <AuthShellTitle>Entrar</AuthShellTitle>
        <AuthShellDescription>Use sua conta</AuthShellDescription>
      </AuthShellHeader>
      <AuthShellContent>formulário</AuthShellContent>
    </AuthShell>,
  )

  expect(screen.getAllByRole('main')).toHaveLength(1)
  expect(screen.getAllByRole('banner')).toHaveLength(1)
  expect(screen.getAllByRole('contentinfo')).toHaveLength(1)
  // a marca no banner, o cartão no main, o crédito no contentinfo (fora do main)
  expect(screen.getByRole('banner').textContent).toContain(m.brand_name())
  expect(screen.getByRole('main').textContent).toContain('formulário')
  expect(screen.getByRole('main').textContent).not.toMatch(/maiyu/i)
  expect(
    screen.getByRole('contentinfo').querySelector('a')?.getAttribute('href'),
  ).toBe('https://maiyu.com.br')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Entrar')
  expect(screen.getByText('Use sua conta')).toBeTruthy()
  expect(screen.getByText('formulário')).toBeTruthy()
  expect(
    screen.getByRole('link', { name: /maiyu/i }).getAttribute('href'),
  ).toBe('https://maiyu.com.br')
})

test('a marca do projeto abre a tela', () => {
  render(<AuthShell>x</AuthShell>)

  // No cabeçalho: projeto cuja marca tem o mesmo texto do crédito ("Maiyu") acharia dois.
  expect(
    within(screen.getByRole('banner')).getByText(m.brand_name()),
  ).toBeTruthy()
})

test('o cartão ancora no topo: a mesma folga em toda tela de sessão, sem centrar na vertical', () => {
  render(
    <AuthShell>
      <AuthShellContent>formulário</AuthShellContent>
    </AuthShell>,
  )

  const main = screen.getByRole('main')
  expect(main.className).toContain('items-start')
  expect(main.className).not.toContain('items-center')
})

/** What the `-auth-aside.tsx` skeleton draws: nothing. */
function EmptyAside(): React.JSX.Element | null {
  return null
}

test('sem coluna da marca (o esqueleto devolve null) a casca segue com os três marcos e sem complementary', () => {
  render(<AuthShell aside={<EmptyAside />}>formulário</AuthShell>)

  expect(screen.getAllByRole('banner')).toHaveLength(1)
  expect(screen.getByRole('main').textContent).toContain('formulário')
  expect(screen.queryByRole('complementary')).toBeNull()
})

test('a coluna da marca do projeto é filha direta da raiz, antes da coluna do formulário e fora do main', () => {
  const { container } = render(
    <AuthShell aside={<AuthShellAside>marca</AuthShellAside>}>
      formulário
    </AuthShell>,
  )

  const aside = screen.getByRole('complementary')
  expect(aside.textContent).toBe('marca')
  expect(screen.getByRole('main').contains(aside)).toBe(false)
  // As variantes `has-[>[data-slot=auth-shell-aside]]` da raiz só casam com filho direto.
  const root = container.querySelector('[data-slot="auth-shell"]')
  expect(root?.firstElementChild).toBe(aside)
  // O banner segue no DOM: só some do `lg` para cima, por CSS, quando a coluna já mostra a marca.
  expect(screen.getAllByRole('banner')).toHaveLength(1)
})
