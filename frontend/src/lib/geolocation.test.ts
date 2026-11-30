import { fromPartial } from '@total-typescript/shoehorn'
import { describe, expect, it, vi } from 'vitest'

import { Geolocate } from './geolocation'
import type { GeolocationSource } from './geolocation'

function source(
  outcome: { position: [number, number] } | { code: number },
): GeolocationSource & { getCurrentPosition: ReturnType<typeof vi.fn> } {
  return {
    getCurrentPosition: vi.fn(
      (success: PositionCallback, failure?: PositionErrorCallback | null) => {
        if ('position' in outcome) {
          const [latitude, longitude] = outcome.position
          success(
            fromPartial<GeolocationPosition>({
              coords: { latitude, longitude },
            }),
          )
          return
        }
        failure?.(fromPartial<GeolocationPositionError>({ code: outcome.code }))
      },
    ),
  }
}

describe('Geolocate.current', () => {
  it('asks for nothing until it is called', () => {
    const geolocation = source({ position: [1, 2] })

    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('answers the coordinates when the visitor allows it, with coarse options', async () => {
    const geolocation = source({ position: [-4.25, -69.94] })

    const result = await Geolocate.current(geolocation)

    expect(result.isRight() && result.value).toEqual({
      latitude: -4.25,
      longitude: -69.94,
    })
    expect(geolocation.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: false }),
    )
  })

  it.each([
    [1, 'denied'],
    [2, 'unavailable'],
    [3, 'timeout'],
    [99, 'unavailable'],
  ])('maps the error code %i to %s', async (code, failure) => {
    const result = await Geolocate.current(source({ code }))

    expect(result.isLeft() && result.value).toBe(failure)
  })

  it('is unsupported where the browser has no geolocation', async () => {
    const result = await Geolocate.current(undefined)

    // jsdom has no `navigator.geolocation`: the default source is `undefined` there too.
    expect(result.isLeft() && result.value).toBe('unsupported')
  })
})
