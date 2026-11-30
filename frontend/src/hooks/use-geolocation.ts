import * as React from 'react'

import { Geolocate } from '#/lib/geolocation'
import type { Coordinates, GeolocationFailure } from '#/lib/geolocation'

export type GeolocationState =
  | { readonly status: 'idle' }
  | { readonly status: 'locating' }
  | { readonly status: 'failed'; readonly failure: GeolocationFailure }

export type UseGeolocation = {
  readonly state: GeolocationState
  /**
   * Asks the browser for the position now. The one door to the permission prompt: call it from a
   * click handler, never from an effect or a render. `null` when it did not come (the failure is
   * in `state`), and also when a newer call took over.
   */
  readonly locate: () => Promise<Coordinates | null>
}

/**
 * The opt-in geolocation of the city filter (bloco `vitrine`, DECISIONS.md #823): nothing is
 * requested on mount, so the page never opens with a permission prompt nobody asked for; the
 * reading starts only when `locate` runs, which is a button's `onClick`. A refusal or an error is a
 * state, not an exception: the caller leaves the filter as it was and shows a quiet notice.
 *
 * The state is the last call's: a second click while the first waits starts a new reading and the
 * first one's answer is dropped, so a slow `timeout` never overwrites the newer result. A reading
 * that lands after the component unmounted writes nothing.
 * _doc-lib: não coberto; MDN, Using the Geolocation API
 * (https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API/Using_the_Geolocation_API,
 * lido pelo fonte do repositório mdn/content: a permissão é pedida por `getCurrentPosition`).
 */
export function useGeolocation(): UseGeolocation {
  const [state, setState] = React.useState<GeolocationState>({ status: 'idle' })
  const latest = React.useRef(0)

  React.useEffect(
    () => () => {
      // Invalidates any reading in flight: the answer of a gone component writes nothing.
      latest.current = -1
    },
    [],
  )

  const locate = React.useCallback(async (): Promise<Coordinates | null> => {
    latest.current += 1
    const mine = latest.current
    setState({ status: 'locating' })

    const result = await Geolocate.current()
    if (latest.current !== mine) return null

    if (result.isLeft()) {
      setState({ status: 'failed', failure: result.value })
      return null
    }
    setState({ status: 'idle' })

    return result.value
  }, [])

  return { state, locate }
}
