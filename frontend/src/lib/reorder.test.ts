import { describe, expect, it } from 'vitest'

import { moveByStep, moveToSlot, reorderOnDrop } from './reorder'

const ALL = ['a', 'b', 'c', 'd', 'e']

describe('reorderOnDrop', () => {
  it('moves the item from where it started to where it landed', () => {
    expect(reorderOnDrop(ALL, { initialIndex: 0, index: 2 })).toEqual([
      'b',
      'c',
      'a',
      'd',
      'e',
    ])
    expect(reorderOnDrop(ALL, { initialIndex: 4, index: 1 })).toEqual([
      'a',
      'e',
      'b',
      'c',
      'd',
    ])
  })

  it('gives null for a drop in place, outside the list or canceled', () => {
    expect(reorderOnDrop(ALL, { initialIndex: 2, index: 2 })).toBeNull()
    expect(reorderOnDrop(ALL, { initialIndex: 0, index: 9 })).toBeNull()
    expect(reorderOnDrop(ALL, null)).toBeNull()
  })

  it('does not touch the list it received', () => {
    const items = [...ALL]
    reorderOnDrop(items, { initialIndex: 0, index: 4 })
    expect(items).toEqual(ALL)
  })
})

describe('moveToSlot', () => {
  const visible = ['a', 'c', 'e']

  it('moves the item to where the item of that visible slot was', () => {
    expect(moveToSlot(ALL, visible, 'a', 2)).toEqual(['b', 'c', 'd', 'e', 'a'])
  })

  it('keeps the items that were not on screen in place', () => {
    expect(moveToSlot(ALL, visible, 'e', 1)).toEqual(['a', 'b', 'e', 'c', 'd'])
  })

  it('gives null when nothing changes or the slot does not exist', () => {
    expect(moveToSlot(ALL, visible, 'c', 1)).toBeNull()
    expect(moveToSlot(ALL, visible, 'c', 7)).toBeNull()
    expect(moveToSlot(ALL, visible, 'z', 0)).toBeNull()
  })
})

describe('moveByStep', () => {
  const visible = ['a', 'c', 'e']

  it('moves the item one slot back or forward among the visible ones', () => {
    expect(moveByStep(ALL, visible, 'c', 1)).toEqual(['a', 'b', 'd', 'e', 'c'])
    expect(moveByStep(ALL, visible, 'c', -1)).toEqual(['c', 'a', 'b', 'd', 'e'])
  })

  it('gives null at either end or for an item that is not on screen', () => {
    expect(moveByStep(ALL, visible, 'a', -1)).toBeNull()
    expect(moveByStep(ALL, visible, 'e', 1)).toBeNull()
    expect(moveByStep(ALL, visible, 'b', 1)).toBeNull()
  })
})
