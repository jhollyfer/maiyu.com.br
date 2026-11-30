// @vitest-environment jsdom
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { DeepLinkId, useDeepLinkOpen } from './use-deep-link-open'

type Item = Readonly<{ id: string; name: string }>

const ITEMS: ReadonlyArray<Item> = [
  { id: 'a1', name: 'Primeiro' },
  { id: '42', name: 'Numero' },
  { id: '665012345678901234567890', name: 'Grande' },
  { id: '12e4', name: 'Expoente' },
  { id: '42.0', name: 'Decimal' },
]

type Probe = {
  readonly open: ReturnType<typeof vi.fn>
  readonly setItems: (items: ReadonlyArray<Item>) => void
  readonly go: (search: string) => Promise<void>
}

function mount(
  path: string,
  initial: ReadonlyArray<Item>,
  param?: string,
): Probe {
  const open = vi.fn()
  let setItems: (items: ReadonlyArray<Item>) => void = () => undefined

  function List(): React.JSX.Element {
    const [items, set] = React.useState(initial)
    setItems = set
    useDeepLinkOpen({ items, idOf: (item) => item.id, open, param })
    return <p>{items.length}</p>
  }

  const history = createMemoryHistory({ initialEntries: [path] })
  const router = createRouter({
    routeTree: createRootRoute({ component: List }),
    history,
  })
  render(<RouterProvider router={router} />)

  return {
    open,
    setItems: (items) => act(() => setItems(items)),
    go: async (search) => {
      await act(async () => {
        history.push(`/${search}`)
        await router.load()
      })
    },
  }
}

describe('useDeepLinkOpen', () => {
  it('opens the item named by ?rowId= once it is on the list', async () => {
    const probe = mount('/?rowId=a1', [])
    await vi.waitFor(() => expect(document.body.textContent).toBe('0'))
    expect(probe.open).not.toHaveBeenCalled()

    probe.setItems(ITEMS)
    expect(probe.open).toHaveBeenCalledTimes(1)
    expect(probe.open).toHaveBeenCalledWith(ITEMS[0])
  })

  it('does not reopen when the list refetches', async () => {
    const probe = mount('/?rowId=a1', ITEMS)
    await vi.waitFor(() => expect(probe.open).toHaveBeenCalledTimes(1))
    probe.setItems([...ITEMS])
    expect(probe.open).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['665012345678901234567890', 2],
    ['12e4', 3],
    ['42.0', 4],
  ])('opens a numeric-looking id as written: %s', async (id, index) => {
    const probe = mount(`/?rowId=${id}`, ITEMS)
    await vi.waitFor(() =>
      expect(probe.open).toHaveBeenCalledWith(ITEMS[index]),
    )
    expect(probe.open).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['665012345678901234567890', 2],
    ['12e4', 3],
    ['42.0', 4],
  ])('opens the link DeepLinkId.href builds: %s', async (id, index) => {
    const probe = mount(DeepLinkId.href('/', id), ITEMS)
    await vi.waitFor(() =>
      expect(probe.open).toHaveBeenCalledWith(ITEMS[index]),
    )
  })

  it('opens again for a new id, and reads a numeric id', async () => {
    const probe = mount('/?rowId=a1', ITEMS)
    await vi.waitFor(() => expect(probe.open).toHaveBeenCalledTimes(1))
    await probe.go('?rowId=42')
    expect(probe.open).toHaveBeenLastCalledWith(ITEMS[1])
  })

  it('does nothing without the param, and honours a custom one', async () => {
    const plain = mount('/', ITEMS)
    await vi.waitFor(() =>
      expect(document.body.textContent).toBe(String(ITEMS.length)),
    )
    expect(plain.open).not.toHaveBeenCalled()

    const custom = mount('/?orderId=a1', ITEMS, 'orderId')
    await vi.waitFor(() => expect(custom.open).toHaveBeenCalledWith(ITEMS[0]))
  })
})

describe('DeepLinkId.read', () => {
  it('keeps the raw text of the param', () => {
    expect(DeepLinkId.read('?rowId=665012345678901234567890', 'rowId')).toBe(
      '665012345678901234567890',
    )
    expect(DeepLinkId.read('?rowId=12e4', 'rowId')).toBe('12e4')
    expect(DeepLinkId.read('?rowId=42.0', 'rowId')).toBe('42.0')
  })

  it('takes off the JSON quotes the router writes for a numeric-looking string', () => {
    expect(DeepLinkId.read('?rowId=%2242%22', 'rowId')).toBe('42')
    expect(DeepLinkId.read('?rowId=%22a%22b%22', 'rowId')).toBe('"a"b"')
  })

  it('is no id when absent, blank or too long', () => {
    expect(DeepLinkId.read('', 'rowId')).toBeNull()
    expect(DeepLinkId.read('?rowId=', 'rowId')).toBeNull()
    expect(DeepLinkId.read('?rowId=%20%20', 'rowId')).toBeNull()
    expect(DeepLinkId.read(`?rowId=${'x'.repeat(201)}`, 'rowId')).toBeNull()
    expect(DeepLinkId.read('?orderId=a1', 'rowId')).toBeNull()
  })
})
