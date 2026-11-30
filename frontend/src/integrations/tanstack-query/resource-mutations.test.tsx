// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { fromPartial } from '@total-typescript/shoehorn'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { z } from '@maiyu/shared'

import type { Api } from './http'
import { TEST_RESOURCE } from './invalidate.fixtures'
import { ResourceMutations } from './resource-mutations'
import type { ResourceCall } from './resource-mutations'

/**
 * The factory's contract (`_standards/frontend.md` §2.3): each hook runs its own route with the
 * variables, converts the body by the schema it was given, and passes the screen's callbacks
 * through. The transport is stubbed: `http.test.ts` covers `request` and `send`.
 */

const API = fromPartial<Api>({})

const { request, send } = vi.hoisted(() => ({
  request: vi.fn(
    async (
      schema: { parse: (value: unknown) => unknown },
      call: (api: Api) => PromiseLike<unknown>,
    ) => schema.parse(await call(API)),
  ),
  send: vi.fn(async (call: (api: Api) => PromiseLike<unknown>) => {
    await call(API)
  }),
}))

vi.mock('./http', () => ({ request, send }))

const PostResponse = z.object({ id: z.string(), title: z.string() })

type PostCreate = { title: string }
type PostUpdate = { id: string; title: string }

function wrapper({
  children,
}: {
  readonly children: React.ReactNode
}): React.JSX.Element {
  return (
    <QueryClientProvider client={new QueryClient()}>
      {children}
    </QueryClientProvider>
  )
}

function setup() {
  const create = vi.fn((_api: Api, body: PostCreate) =>
    Promise.resolve({ id: '1', title: body.title, extra: 'stripped' }),
  )
  const update = vi.fn((_api: Api, variables: PostUpdate) =>
    Promise.resolve({ id: variables.id, title: variables.title }),
  )
  const archive = vi.fn<ResourceCall<string>>(() => Promise.resolve(null))
  const unarchive = vi.fn<ResourceCall<string>>(() => Promise.resolve(null))
  const remove = vi.fn<ResourceCall<string>>(() => Promise.resolve(null))

  const posts = {
    ...ResourceMutations.crud(TEST_RESOURCE, {
      create: { response: PostResponse, call: create },
      update: { response: PostResponse, call: update },
    }),
    ...ResourceMutations.trash(TEST_RESOURCE, { archive, unarchive, remove }),
  }

  return { posts, create, update, archive, unarchive, remove }
}

describe('ResourceMutations', () => {
  it('carries the resource name, for the screen to invalidate by it', () => {
    expect(setup().posts.resource).toBe(TEST_RESOURCE)
  })

  it('creates and updates through their own route, returning the body as the schema reads it', async () => {
    const { posts, create, update } = setup()
    const { result: created } = renderHook(() => posts.useCreate(), {
      wrapper,
    })
    const { result: updated } = renderHook(() => posts.useUpdate(), {
      wrapper,
    })

    let createdPost: unknown
    let updatedPost: unknown
    await act(async () => {
      createdPost = await created.current.mutateAsync({ title: 'Olá' })
      updatedPost = await updated.current.mutateAsync({
        id: '1',
        title: 'Novo',
      })
    })

    expect(create).toHaveBeenCalledWith(API, { title: 'Olá' })
    expect(update).toHaveBeenCalledWith(API, { id: '1', title: 'Novo' })
    expect(createdPost).toEqual({ id: '1', title: 'Olá' })
    expect(updatedPost).toEqual({ id: '1', title: 'Novo' })
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('archives, restores and deletes by id, with no body to read', async () => {
    const { posts, archive, unarchive, remove } = setup()
    const hooks = renderHook(
      () => ({
        archive: posts.useArchive(),
        unarchive: posts.useUnarchive(),
        remove: posts.useDelete(),
      }),
      { wrapper },
    )

    await act(async () => {
      await hooks.result.current.archive.mutateAsync('7')
      await hooks.result.current.unarchive.mutateAsync('7')
      await hooks.result.current.remove.mutateAsync('7')
    })

    expect(archive).toHaveBeenCalledWith(API, '7')
    expect(unarchive).toHaveBeenCalledWith(API, '7')
    expect(remove).toHaveBeenCalledWith(API, '7')
    expect(send).toHaveBeenCalledTimes(3)
  })

  it('passes the screen callbacks through: the hook holds only the mutationFn', async () => {
    const { posts } = setup()
    const onSuccess = vi.fn()
    const { result } = renderHook(() => posts.useCreate({ onSuccess }), {
      wrapper,
    })

    await act(async () => {
      await result.current.mutateAsync({ title: 'Olá' })
    })

    expect(onSuccess).toHaveBeenCalledWith(
      { id: '1', title: 'Olá' },
      { title: 'Olá' },
      undefined,
      expect.anything(),
    )
  })
})
