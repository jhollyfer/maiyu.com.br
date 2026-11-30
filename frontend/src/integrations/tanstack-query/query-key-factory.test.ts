import { describe, expect, expectTypeOf, it } from 'vitest'

import { KeyFamilies, resourceKeys } from './query-key-factory'
import type { FamilyName } from './query-key-factory'

const posts = resourceKeys<{ readonly page: number }>()(
  'administrator',
  'posts',
)

describe('resourceKeys', () => {
  it('when building a resource, every key starts with the [module, resource] prefix', () => {
    expect(posts.all).toEqual(['administrator', 'posts'])
    expect(posts.lists()).toEqual(['administrator', 'posts', 'list'])
    expect(posts.list({ page: 2 })).toEqual([
      'administrator',
      'posts',
      'list',
      { page: 2 },
    ])
    expect(posts.detail('1')).toEqual(['administrator', 'posts', 'detail', '1'])
  })

  it('when reading a detail, it is not under the listing prefix', () => {
    expect(posts.detail('1').slice(0, 3)).not.toEqual(posts.lists())
    expect(posts.detail('1').slice(0, 3)).toEqual(posts.details())
  })
})

describe('KeyFamilies', () => {
  const families = new KeyFamilies(
    {
      'administrator.posts': posts.all,
      'administrator.dashboard': ['administrator', 'dashboard'],
    },
    {
      'administrator.posts': ['administrator.dashboard'],
      'administrator.dashboard': [],
    },
  )

  it('when asked for a family, it returns the factory root', () => {
    expect(families.familyOf('administrator.posts')).toBe(posts.all)
  })

  it('when asked for the families of a resource, it returns its own then its dependents', () => {
    expect(families.familiesOf('administrator.posts')).toEqual([
      ['administrator', 'posts'],
      ['administrator', 'dashboard'],
    ])
    expect(families.dependentsOf('administrator.dashboard')).toEqual([])
  })

  it('names exactly the families of the map, and none when the map is empty', () => {
    expectTypeOf<FamilyName<typeof families>>().toEqualTypeOf<
      'administrator.posts' | 'administrator.dashboard'
    >()
    expectTypeOf(new KeyFamilies({}, {})).toEqualTypeOf<KeyFamilies<never>>()
    expectTypeOf<FamilyName<KeyFamilies<never>>>().toBeNever()
    // Nothing can be asked of an empty map, so nothing reaches a line it does not have.
    expectTypeOf<Parameters<KeyFamilies<never>['familiesOf']>[0]>().toBeNever()
  })
})
