// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'

import {
  LegalPage,
  LegalPageSection,
  LegalPageTitle,
  LegalPageToc,
  LegalPageUpdatedAt,
} from '#/components/common/legal-page/legal-page'
import { formatApiDayLong } from '#/lib/i18n'
import { m } from '#/paraglide/messages'

afterEach(cleanup)

const SECTIONS = [
  { id: 'dados', title: 'Dados que coletamos' },
  { id: 'direitos', title: 'Seus direitos' },
]

function Privacy(): React.JSX.Element {
  return (
    <LegalPage>
      <LegalPageTitle>Política de privacidade</LegalPageTitle>
      <LegalPageUpdatedAt date="2026-11-16" />
      <LegalPageToc items={SECTIONS} />
      <LegalPageSection id="dados" title="Dados que coletamos">
        <p>Nome e e-mail.</p>
        <ul>
          <li>Conta</li>
          <li>Pedidos</li>
        </ul>
      </LegalPageSection>
      <LegalPageSection id="direitos" title="Seus direitos">
        <p>Acesso e correção.</p>
      </LegalPageSection>
    </LegalPage>
  )
}

describe('LegalPage', () => {
  it('has one h1 and one h2 per section, each section named by its heading', () => {
    render(<Privacy />)

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const section = screen.getByRole('region', { name: 'Seus direitos' })
    expect(section.getAttribute('aria-labelledby')).toBe('direitos')
    expect(within(section).getByText('Acesso e correção.')).toBeDefined()
  })

  it('shows the day of the last revision in the language and keeps the ISO day in <time>', () => {
    const { container } = render(<Privacy />)

    const time = container.querySelector('time')
    expect(time?.getAttribute('dateTime')).toBe('2026-11-16')
    expect(time?.textContent).toBe(
      m.kit_legal_updated_at({ date: formatApiDayLong('2026-11-16') }),
    )
  })

  it('summarizes the sections as anchors to their headings', () => {
    render(<Privacy />)

    const toc = screen.getByRole('navigation', { name: m.kit_legal_toc() })
    const links = within(toc).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '#dados',
      '#direitos',
    ])
    expect(links[0]?.textContent).toBe('Dados que coletamos')
    expect(document.getElementById('dados')?.tagName).toBe('H2')
  })

  it('passes axe', async () => {
    const { container } = render(<Privacy />)

    expect((await axe.run(container)).violations).toEqual([])
  })
})
