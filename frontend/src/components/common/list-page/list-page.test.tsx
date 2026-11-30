// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import {
  ListPageEmpty,
  ListPageItem,
  ListPageList,
  ListPageSection,
} from './list-page'
import { ListPageHero, ListPageHeroTitle } from './list-page-hero'
import { ListPageSearch } from './list-page-search'

describe('ListPage', () => {
  it('when composed, the hero title is the h1 and the records are list items', () => {
    render(
      <>
        <ListPageHero>
          <ListPageHeroTitle>Notícias</ListPageHeroTitle>
        </ListPageHero>
        <ListPageSection>
          <ListPageList>
            <ListPageItem>item</ListPageItem>
          </ListPageList>
        </ListPageSection>
      </>,
    )

    expect(
      screen.getByRole('heading', { level: 1, name: 'Notícias' }),
    ).toBeTruthy()
    expect(screen.getByRole('listitem').textContent).toBe('item')
  })

  it('when a search term is given, the empty state names it; without one, it shows the children', () => {
    const { rerender } = render(<ListPageEmpty search="raro" />)
    expect(
      screen.getByText(m.kit_list_page_empty_search_title({ search: 'raro' })),
    ).toBeTruthy()

    rerender(<ListPageEmpty>Nada publicado ainda.</ListPageEmpty>)
    expect(screen.getByText('Nada publicado ainda.')).toBeTruthy()
  })

  it('Enter applies the typed term, and the clear button clears it', () => {
    const onSearch = vi.fn()
    const { rerender } = render(
      <ListPageSearch value={undefined} onSearch={onSearch} />,
    )
    const input = screen.getByRole('textbox')

    fireEvent.change(input, { target: { value: 'eventos' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSearch).toHaveBeenCalledWith('eventos')
    expect(input.getAttribute('enterkeyhint')).toBe('search')

    rerender(<ListPageSearch value="eventos" onSearch={onSearch} />)
    fireEvent.click(
      screen.getByRole('button', { name: m.kit_table_search_clear() }),
    )
    expect(onSearch).toHaveBeenLastCalledWith(undefined)
  })
})
