import { describe, expect, it } from 'vitest'

import { Rule, z } from '@maiyu/shared'

import { ListDeps } from './list-deps'

const PostListValidator = z.object({
  ...Rule.paginationFields(),
  ...Rule.trashedField(),
})

describe('ListDeps', () => {
  it('keeps only the keys of the listing, so a key the loader does not read never reloads it', () => {
    expect(
      ListDeps.of(PostListValidator, {
        page: 2,
        search: 'ana',
        open: 'post-7',
        tab: 'history',
      }),
    ).toEqual({ page: 2, search: 'ana' })
  })

  it('gives the same deps for the same validated search', () => {
    const search = { page: 1, perPage: 20, trashed: 'only' }

    expect(ListDeps.of(PostListValidator, search)).toEqual(
      ListDeps.of(PostListValidator, { ...search, open: 'x' }),
    )
  })
})
