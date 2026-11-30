// @vitest-environment jsdom

import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { Paginated } from '@maiyu/shared'

import { useListCache } from './list-cache'

type Row = { readonly id: string; readonly title: string }

const LISTS = ['administrator', 'posts', 'list'] as const
const PAGE_1 = [...LISTS, { page: 1 }] as const
const PAGE_2 = [...LISTS, { page: 2 }] as const
const MUTATION = ['administrator', 'posts', 'move'] as const
const META = {
  total: 3,
  perPage: 2,
  currentPage: 1,
  lastPage: 2,
  firstPage: 1,
  firstPageUrl: '/?page=1',
  lastPageUrl: '/?page=2',
  nextPageUrl: null,
  previousPageUrl: null,
}

function page(data: Array<Row>): Paginated<Row> {
  return { meta: META, data }
}

function setup() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(
    PAGE_1,
    page([
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
    ]),
  )
  queryClient.setQueryData(PAGE_2, page([{ id: 'c', title: 'C' }]))

  function wrapper({ children }: { readonly children: React.ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }

  const { result } = renderHook(
    () =>
      useListCache<Row>({
        queryKey: PAGE_1,
        listsKey: LISTS,
        mutationKey: MUTATION,
        getId: (row) => row.id,
      }),
    { wrapper },
  )

  return { cache: result.current, queryClient, wrapper }
}

type Answer = { readonly resolve: () => void; readonly reject: () => void }

/** Two edits of row `a` through `useMutation`, each answered by hand. */
function twoWrites(
  wrapper: (props: { readonly children: React.ReactNode }) => React.JSX.Element,
) {
  const answers: Array<Answer> = []
  const { result } = renderHook(
    () => {
      const cache = useListCache<Row>({
        queryKey: PAGE_1,
        listsKey: LISTS,
        mutationKey: MUTATION,
        getId: (row) => row.id,
      })
      return useMutation({
        mutationKey: MUTATION,
        mutationFn: () =>
          new Promise<void>((resolve, reject) => {
            answers.push({ resolve, reject: () => reject(new Error('409')) })
          }),
        onMutate: (title: string) =>
          cache.applyOptimistic((rows) =>
            rows.map((row) => {
              if (row.id === 'a') return { ...row, title }
              return row
            }),
          ),
        onError: (_error, _title, snapshot) => cache.rollback(snapshot),
        onSettled: () => cache.settle(),
      })
    },
    { wrapper },
  )
  return { result, answers }
}

describe('useListCache', () => {
  it('cancels the in-flight fetch of the page before writing its rows', async () => {
    const { cache, queryClient } = setup()
    const cancel = vi.spyOn(queryClient, 'cancelQueries')

    await cache.setRows((rows) => rows.filter((row) => row.id !== 'a'))

    expect(cancel).toHaveBeenCalledWith({ queryKey: PAGE_1, exact: true })
    expect(queryClient.getQueryData<Paginated<Row>>(PAGE_1)?.data).toEqual([
      { id: 'b', title: 'B' },
    ])
  })

  it('writes optimistically and puts the page back from the snapshot on refusal', async () => {
    const { cache, queryClient } = setup()
    const before = structuredClone(
      queryClient.getQueryData<Paginated<Row>>(PAGE_1),
    )

    const snapshot = await cache.applyOptimistic((rows) => rows.toReversed())
    expect(
      queryClient.getQueryData<Paginated<Row>>(PAGE_1)?.data.map((r) => r.id),
    ).toEqual(['b', 'a'])

    await cache.rollback(snapshot)
    expect(queryClient.getQueryData(PAGE_1)).toEqual(before)
  })

  it('leaves an empty entry empty: there is no page to patch before the first fetch', async () => {
    const queryClient = new QueryClient()
    const { result } = renderHook(
      () =>
        useListCache<Row>({
          queryKey: PAGE_1,
          listsKey: LISTS,
          mutationKey: MUTATION,
          getId: (row) => row.id,
        }),
      {
        wrapper: ({ children }: { readonly children: React.ReactNode }) =>
          createElement(QueryClientProvider, { client: queryClient }, children),
      },
    )

    await result.current.setRows(() => [{ id: 'x', title: 'X' }])

    expect(queryClient.getQueryData(PAGE_1)).toBeUndefined()
  })

  it('puts the saved record in every listing that holds it, and no other', async () => {
    const { cache, queryClient } = setup()
    const other = queryClient.getQueryData(PAGE_2)

    await cache.replaceInAllLists({ id: 'b', title: 'B2' })

    expect(queryClient.getQueryData<Paginated<Row>>(PAGE_1)?.data).toEqual([
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B2' },
    ])
    expect(queryClient.getQueryData(PAGE_2)).toBe(other)
  })

  it('leaves an entry under the prefix that is not a page (infinite) as it is', async () => {
    const { cache, queryClient } = setup()
    const infinite = {
      pages: [page([{ id: 'b', title: 'B' }])],
      pageParams: [1],
    }
    queryClient.setQueryData([...LISTS, 'infinite'], infinite)

    await cache.replaceInAllLists({ id: 'b', title: 'B2' })

    expect(queryClient.getQueryData([...LISTS, 'infinite'])).toBe(infinite)
  })

  it('with two writes in flight, the refusal of the first keeps the second and only the last refetches', async () => {
    const { queryClient, wrapper } = setup()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const { result, answers } = twoWrites(wrapper)

    act(() => result.current.mutate('A1'))
    await waitFor(() => expect(answers).toHaveLength(1))
    act(() => result.current.mutate('A2'))
    await waitFor(() => expect(answers).toHaveLength(2))

    // The first is refused while the second is in flight: the second's write stays.
    await act(async () => answers[0]?.reject())
    expect(
      queryClient.getQueryData<Paginated<Row>>(PAGE_1)?.data[0]?.title,
    ).toBe('A2')
    expect(invalidate).not.toHaveBeenCalled()

    // The last one settles: now the server's truth comes back.
    await act(async () => answers[1]?.resolve())
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: LISTS }),
    )
  })

  it('when the second is accepted before the first is refused, the refusal refetches instead of restoring', async () => {
    const { queryClient, wrapper } = setup()
    const invalidate = vi
      .spyOn(queryClient, 'invalidateQueries')
      .mockResolvedValue(undefined)
    const { result, answers } = twoWrites(wrapper)

    act(() => result.current.mutate('A1'))
    await waitFor(() => expect(answers).toHaveLength(1))
    act(() => result.current.mutate('A2'))
    await waitFor(() => expect(answers).toHaveLength(2))

    await act(async () => answers[1]?.resolve())
    expect(invalidate).not.toHaveBeenCalled()

    // The snapshot of the first does not hold the accepted A2: putting it back would blink.
    await act(async () => answers[0]?.reject())
    expect(
      queryClient.getQueryData<Paginated<Row>>(PAGE_1)?.data[0]?.title,
    ).toBe('A2')
    expect(invalidate).toHaveBeenCalledWith({ queryKey: LISTS })
  })

  it('alone, the refusal puts the snapshot back', async () => {
    const { queryClient, wrapper } = setup()
    const { result } = renderHook(
      () => {
        const cache = useListCache<Row>({
          queryKey: PAGE_1,
          listsKey: LISTS,
          mutationKey: MUTATION,
          getId: (row) => row.id,
        })
        return useMutation({
          mutationKey: MUTATION,
          mutationFn: () => Promise.reject(new Error('409')),
          onMutate: () => cache.applyOptimistic((rows) => rows.toReversed()),
          onError: (_error, _vars: void, snapshot) => cache.rollback(snapshot),
        })
      },
      { wrapper },
    )

    await act(async () => {
      await result.current.mutateAsync().catch(() => undefined)
    })

    expect(
      queryClient.getQueryData<Paginated<Row>>(PAGE_1)?.data.map((r) => r.id),
    ).toEqual(['a', 'b'])
  })
})
