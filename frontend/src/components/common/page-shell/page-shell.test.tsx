// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PageShell, PageShellContent } from './page-shell'

describe('PageShellContent', () => {
  it('filhos não encolhem: o Card não é cortado, a área é que rola', () => {
    const { container } = render(
      <PageShell>
        <PageShellContent>
          <div data-testid="card">conteúdo</div>
        </PageShellContent>
      </PageShell>,
    )
    const content = container.querySelector('[data-slot="page-shell-content"]')

    expect(content?.className).toContain('*:shrink-0')
    expect(content?.className).toContain('overflow-auto')
  })

  it('a área que rola recebe foco do teclado e tem nome (axe scrollable-region-focusable)', () => {
    const { container, rerender } = render(
      <PageShell>
        <PageShellContent>lista</PageShellContent>
      </PageShell>,
    )
    const content = container.querySelector('[data-slot="page-shell-content"]')

    expect(content?.getAttribute('tabindex')).toBe('0')
    expect(content?.getAttribute('role')).toBe('region')
    expect(content?.getAttribute('aria-label')?.length).toBeGreaterThan(0)

    rerender(
      <PageShell>
        <PageShellContent aria-label="Pedidos">lista</PageShellContent>
      </PageShell>,
    )
    expect(content?.getAttribute('aria-label')).toBe('Pedidos')
  })

  it('o esqueleto (aria-hidden) não leva foco nem região: sem foco escondido (axe aria-hidden-focus)', () => {
    const { container } = render(
      <PageShell>
        <PageShellContent aria-hidden>carregando</PageShellContent>
      </PageShell>,
    )
    const content = container.querySelector('[data-slot="page-shell-content"]')

    expect(content?.hasAttribute('tabindex')).toBe(false)
    expect(content?.hasAttribute('role')).toBe(false)
  })
})
