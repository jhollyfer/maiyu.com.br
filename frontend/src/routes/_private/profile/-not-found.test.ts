import { isNotFound } from '@tanstack/react-router'
import { describe, expect, it } from 'vitest'

import { PanelShellNotFound } from '#/components/common/panel-shell/panel-shell-not-found'

import { Route } from './$'

/** What the wildcard throws when the router runs its `beforeLoad`. */
function thrown(): unknown {
  const { beforeLoad } = Route.options
  if (!beforeLoad) throw new Error('the profile wildcard has no beforeLoad')

  try {
    // The mold reads nothing of the context: it only throws.
    Reflect.apply(beforeLoad, undefined, [])
  } catch (error) {
    return error
  }

  return undefined
}

describe('the wildcard of the profile', () => {
  it('an address below /profile that does not exist is a not found, never the storefront wildcard', () => {
    expect(isNotFound(thrown())).toBe(true)
  })

  it('the screen is the panel one, drawn inside the shell', () => {
    expect(Route.options.notFoundComponent).toBe(PanelShellNotFound)
  })

  it('keeps the shell of the profile: the consumer for who buys, the panel for the rest', () => {
    expect(Route.options.staticData?.shell).toBe('account')
  })
})
