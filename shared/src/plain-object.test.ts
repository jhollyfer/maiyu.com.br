import { describe, expect, it } from 'vitest'

import { PlainObject } from './plain-object.js'

describe('PlainObject', () => {
  it('when the value is an object literal, it is a plain object', () => {
    expect(PlainObject.is({ a: 1 })).toBe(true)
  })

  it('when the value is null, an array or a primitive, it is not', () => {
    for (const value of [null, undefined, [], 'a', 1, true]) {
      expect(PlainObject.is(value), String(value)).toBe(false)
    }
  })

  it('when a field is read from an object, it returns the value, and undefined from anything else', () => {
    expect(PlainObject.field({ a: 1 }, 'a')).toBe(1)
    expect(PlainObject.field([1], '0')).toBeUndefined()
    expect(PlainObject.field('text', 'length')).toBeUndefined()
  })

  it('when keys are omitted, the copy lacks them and the source is untouched', () => {
    const source = { a: 1, b: 'two', c: true }

    expect(PlainObject.omit(source, ['a', 'c'])).toEqual({ b: 'two' })
    expect(source).toEqual({ a: 1, b: 'two', c: true })
  })

  it('when no key is omitted, it returns a new object', () => {
    const source = { a: 1 }
    const copy = PlainObject.omit(source, [])

    expect(copy).toEqual(source)
    expect(copy).not.toBe(source)
  })
})
