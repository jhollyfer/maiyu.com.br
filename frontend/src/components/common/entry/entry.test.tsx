// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Entry, EntryMedia, EntryMeta, EntrySummary, EntryTitle } from './entry'

afterEach(cleanup)

describe('Entry', () => {
  it('when composed, it renders each part in the order written', () => {
    const { container } = render(
      <Entry>
        <EntryMedia>cover</EntryMedia>
        <EntryMeta>meta</EntryMeta>
        <EntryTitle>title</EntryTitle>
        <EntrySummary>summary</EntrySummary>
      </Entry>,
    )

    const slots = Array.from(container.querySelectorAll('[data-slot]')).map(
      (node) => node.getAttribute('data-slot'),
    )
    expect(slots).toEqual([
      'entry',
      'entry-media',
      'entry-meta',
      'entry-title',
      'entry-summary',
    ])
  })

  it('when the title is rendered, it is a level-three heading', () => {
    render(
      <Entry>
        <EntryTitle>title</EntryTitle>
      </Entry>,
    )

    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('title')
  })

  it('when a part is omitted, the entry still renders the others', () => {
    render(
      <Entry>
        <EntryTitle>only title</EntryTitle>
      </Entry>,
    )

    expect(screen.getByText('only title')).toBeTruthy()
  })
})
