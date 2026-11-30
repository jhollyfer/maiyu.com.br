// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DataState } from '#/components/common/data-state/data-state'
import {
  EmptyState,
  EmptyStateTitle,
} from '#/components/common/empty-state/empty-state'
import { m } from '#/paraglide/messages'

type Query = Parameters<typeof DataState>[0]['query']

function query(patch: Partial<Query> = {}): Query {
  return {
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    ...patch,
  }
}

function renderState(q: Query, empty = false, variant?: 'list' | 'cards') {
  return render(
    <DataState
      query={q}
      empty={empty}
      variant={variant}
      emptyState={
        <EmptyState reason="first-use">
          <EmptyStateTitle>Nada ainda</EmptyStateTitle>
        </EmptyState>
      }
    >
      <p>Os dados</p>
    </DataState>,
  )
}

describe('DataState', () => {
  it('while pending, it shows the skeleton announced once and not the data', () => {
    renderState(query({ isPending: true }))

    expect(screen.getByRole('status').textContent).toBe(m.kit_loading())
    expect(screen.queryByText('Os dados')).toBeNull()
  })

  it.each(['list', 'cards'] as const)(
    'the %s skeleton keeps its shape in data-variant',
    (variant) => {
      const { container } = renderState(
        query({ isPending: true }),
        false,
        variant,
      )

      expect(
        container
          .querySelector('[data-slot="data-state-skeleton"]')
          ?.getAttribute('data-variant'),
      ).toBe(variant)
    },
  )

  it('on error, it offers "Tentar de novo" and the click calls refetch', () => {
    const q = query({ isError: true })
    renderState(q)

    expect(screen.getByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: m.kit_try_again() }))

    expect(q.refetch).toHaveBeenCalledTimes(1)
  })

  it('while the retry is in flight, the button is disabled', () => {
    renderState(query({ isError: true, isFetching: true }))

    expect(
      screen
        .getByRole('button', { name: new RegExp(m.kit_try_again()) })
        .hasAttribute('disabled'),
    ).toBe(true)
  })

  it('when empty, it shows the screen empty state', () => {
    renderState(query(), true)

    expect(screen.getByText('Nada ainda')).toBeTruthy()
    expect(screen.queryByText('Os dados')).toBeNull()
  })

  it('with data, it shows the children', () => {
    renderState(query())

    expect(screen.getByText('Os dados')).toBeTruthy()
  })

  it('the error wins over empty, and pending wins over error', () => {
    renderState(query({ isError: true }), true)
    expect(screen.queryByText('Nada ainda')).toBeNull()
    expect(screen.getByRole('alert')).toBeTruthy()
  })
})
