import { describe, expect, it } from 'vitest'

import { m } from '#/paraglide/messages'

/**
 * The description the 404 route brings to `pageHead`: the 404 without its own would inherit the home's.
 */
describe('public route descriptions', () => {
  it('the 404 description is its own, not the home one', () => {
    expect(m.kit_not_found_description()).not.toBe(m.site_description())
  })
})
