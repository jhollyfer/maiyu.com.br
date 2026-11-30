import { describe, expect, it } from 'vitest'

import { InfinitePage } from './infinite-page'

function page(currentPage: number, lastPage: number) {
  return { meta: { currentPage, lastPage } }
}

describe('InfinitePage', () => {
  it('asks for the next page while there is one', () => {
    expect(InfinitePage.nextOrUndefined(page(1, 3))).toBe(2)
    expect(InfinitePage.nextOrUndefined(page(2, 3))).toBe(3)
  })

  it('stops with undefined on the last page, and on an empty listing', () => {
    expect(InfinitePage.nextOrUndefined(page(3, 3))).toBeUndefined()
    // Lucid answers `lastPage: 1` for zero rows, and a page past the end is also the end.
    expect(InfinitePage.nextOrUndefined(page(1, 1))).toBeUndefined()
    expect(InfinitePage.nextOrUndefined(page(4, 3))).toBeUndefined()
  })

  it('starts at page 1', () => {
    expect(InfinitePage.FIRST).toBe(1)
  })
})
