import * as React from 'react'

import { useGeolocation } from '#/hooks/use-geolocation'
import type { Coordinates } from '#/lib/geolocation'
import { NearestCity } from '#/lib/nearest-city'
import { m } from '#/paraglide/messages'

type LocateCityOptions = {
  /** The catalog, each city with its centre (`cities.latitude` and `longitude`). */
  readonly cities: ReadonlyArray<Coordinates & { readonly slug: string }>
  /** What to do with the nearest city: the filter writes the URL, the switcher goes there. */
  readonly onPick: (slug: string) => void
}

export type UseLocateCity = {
  readonly locating: boolean
  /** The quiet line after a refused or failed reading; `null` while there is nothing to say. */
  readonly notice: string | null
  /**
   * "Usar minha localização": the one door to the browser's permission prompt. Call it from a click
   * handler, never from an effect or a render. A refusal or an error picks nothing and sets `notice`.
   */
  readonly locate: () => Promise<void>
}

/**
 * "Use my location" of the city pieces (`CitySwitcher`, `CityFilter`), the opt-in geolocation of
 * DECISIONS.md #823 and #845: `useGeolocation` reads the position only when `locate` runs, and
 * `NearestCity` turns it into the city of the catalog with the closest centre. The position is
 * dropped as soon as the city is chosen: nothing is stored or sent. Without permission, on error or
 * on timeout the current city stays and the notice says so.
 */
export function useLocateCity({
  cities,
  onPick,
}: LocateCityOptions): UseLocateCity {
  const { state, locate: readPosition } = useGeolocation()

  const locate = React.useCallback(async (): Promise<void> => {
    const position = await readPosition()
    if (!position) return

    const slug = NearestCity.of(position, cities)
    if (slug) onPick(slug)
  }, [readPosition, cities, onPick])

  let notice: string | null = null
  if (state.status === 'failed') {
    notice = m.kit_city_locate_unavailable()
    if (state.failure === 'denied') notice = m.kit_city_locate_denied()
  }

  return { locating: state.status === 'locating', notice, locate }
}
