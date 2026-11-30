import * as React from 'react'

import type { UseLocateCity } from '#/hooks/use-locate-city'
import { useRequiredContext } from '#/hooks/use-required-context'
import type { CityResponse } from '@maiyu/shared'

/** What the parts of the switcher need of a city: its name, its slug and where it is. */
export type CitySwitcherCity = Pick<
  CityResponse,
  'slug' | 'name' | 'latitude' | 'longitude'
>

export type CitySwitcherContextValue = {
  readonly cities: ReadonlyArray<CitySwitcherCity>
  /** The city of the URL (`CityPath.slugOf`), `''` outside a city. */
  readonly current: string
  /** Remembers the city (`CityCookie`) and goes to the same page in it. */
  readonly choose: (slug: string) => void
  readonly locator: UseLocateCity
}

export const CitySwitcherContext =
  React.createContext<CitySwitcherContextValue | null>(null)

export function useCitySwitcherContext(part: string): CitySwitcherContextValue {
  return useRequiredContext(CitySwitcherContext, part, 'CitySwitcher')
}
