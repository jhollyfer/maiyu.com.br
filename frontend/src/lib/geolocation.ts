import { left, right } from '@maiyu/shared'
import type { Either } from '@maiyu/shared'

/** A position, in degrees, as the cities of the catalog carry theirs. */
export type Coordinates = {
  readonly latitude: number
  readonly longitude: number
}

/**
 * Why a position did not come, in the words of the Geolocation API
 * (`GeolocationPositionError`): `denied` is the person's refusal (code 1, also what an insecure
 * context answers), `unavailable` is code 2, `timeout` is code 3, and `unsupported` is a browser
 * with no `navigator.geolocation`.
 */
export type GeolocationFailure =
  'denied' | 'unavailable' | 'timeout' | 'unsupported'

/** The slice of `Geolocation` the class uses, so a test hands in its own. */
export type GeolocationSource = Pick<Geolocation, 'getCurrentPosition'>

/**
 * One reading of the visitor's position, asked for on purpose and never before: `getCurrentPosition`
 * is what raises the browser's permission prompt, so it runs only when someone calls `current()`,
 * and the caller is a click ("usar minha localização"), never a mount. The position stays in
 * memory of the caller and goes nowhere: the kit turns it into the nearest city and drops it
 * (`NearestCity`). Coarse accuracy and a cached reading up to 10 minutes old are enough to pick a
 * city, and spare the battery and the wait.
 * _doc-lib: não coberto; MDN, Using the Geolocation API
 * (https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API/Using_the_Geolocation_API,
 * lido pelo fonte em github.com/mdn/content: `getCurrentPosition`, `PositionOptions`,
 * `maximumAge`, `timeout`; a página do site não abriu da sessão).
 */
export class Geolocate {
  static readonly OPTIONS: PositionOptions = {
    enableHighAccuracy: false,
    maximumAge: 10 * 60 * 1000,
    timeout: 10 * 1000,
  }

  /** The browser's own source; `undefined` where there is none (old browser, server render). */
  static browser(): GeolocationSource | undefined {
    if (typeof navigator === 'undefined') return undefined

    return navigator.geolocation
  }

  static current(
    source: GeolocationSource | undefined = Geolocate.browser(),
  ): Promise<Either<GeolocationFailure, Coordinates>> {
    if (!source) return Promise.resolve(left('unsupported'))

    return new Promise((resolve) => {
      source.getCurrentPosition(
        (position) =>
          resolve(
            right({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            }),
          ),
        (error) => resolve(left(Geolocate.failureOf(error.code))),
        Geolocate.OPTIONS,
      )
    })
  }

  private static failureOf(code: number): GeolocationFailure {
    if (code === 1) return 'denied'
    if (code === 3) return 'timeout'

    return 'unavailable'
  }
}
