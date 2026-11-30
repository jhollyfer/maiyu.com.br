// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Geolocate } from '#/lib/geolocation'
import type { Coordinates, GeolocationFailure } from '#/lib/geolocation'
import { left, right } from '@maiyu/shared'
import type { Either } from '@maiyu/shared'

import { useGeolocation } from './use-geolocation'

afterEach(() => {
  vi.restoreAllMocks()
})

type Reading = Either<GeolocationFailure, Coordinates>

function deferred() {
  let resolve: (reading: Reading) => void = () => undefined
  const promise = new Promise<Reading>((done) => {
    resolve = done
  })

  return { promise, resolve }
}

describe('useGeolocation', () => {
  it('asks for nothing on mount: no permission prompt before a click', () => {
    const current = vi.spyOn(Geolocate, 'current')

    const { result } = renderHook(() => useGeolocation())

    expect(current).not.toHaveBeenCalled()
    expect(result.current.state).toEqual({ status: 'idle' })
  })

  it('locate returns the coordinates when the visitor allows it', async () => {
    const position = { latitude: -4.25, longitude: -69.94 }
    vi.spyOn(Geolocate, 'current').mockResolvedValue(right(position))
    const { result } = renderHook(() => useGeolocation())

    let found: Coordinates | null = null
    await act(async () => {
      found = await result.current.locate()
    })

    expect(found).toEqual(position)
    expect(result.current.state).toEqual({ status: 'idle' })
  })

  it.each<GeolocationFailure>([
    'denied',
    'unavailable',
    'timeout',
    'unsupported',
  ])(
    'a %s answer is a state and a null, never an exception',
    async (failure) => {
      vi.spyOn(Geolocate, 'current').mockResolvedValue(left(failure))
      const { result } = renderHook(() => useGeolocation())

      let found: Coordinates | null = { latitude: 0, longitude: 0 }
      await act(async () => {
        found = await result.current.locate()
      })

      expect(found).toBeNull()
      expect(result.current.state).toEqual({ status: 'failed', failure })
    },
  )

  it('shows locating while the browser decides', async () => {
    const pending = deferred()
    vi.spyOn(Geolocate, 'current').mockReturnValue(pending.promise)
    const { result } = renderHook(() => useGeolocation())

    let call: Promise<Coordinates | null> = Promise.resolve(null)
    act(() => {
      call = result.current.locate()
    })
    expect(result.current.state).toEqual({ status: 'locating' })

    await act(async () => {
      pending.resolve(right({ latitude: 1, longitude: 2 }))
      await call
    })
    expect(result.current.state).toEqual({ status: 'idle' })
  })

  it('drops the answer of a reading a newer one replaced', async () => {
    const first = deferred()
    const second = deferred()
    vi.spyOn(Geolocate, 'current')
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const { result } = renderHook(() => useGeolocation())

    let a: Promise<Coordinates | null> = Promise.resolve(null)
    let b: Promise<Coordinates | null> = Promise.resolve(null)
    act(() => {
      a = result.current.locate()
      b = result.current.locate()
    })
    await act(async () => {
      second.resolve(right({ latitude: 3, longitude: 4 }))
      first.resolve(left('timeout'))
      await Promise.all([a, b])
    })

    await expect(a).resolves.toBeNull()
    await expect(b).resolves.toEqual({ latitude: 3, longitude: 4 })
    expect(result.current.state).toEqual({ status: 'idle' })
  })

  it('writes nothing when the answer lands after unmount', async () => {
    const pending = deferred()
    vi.spyOn(Geolocate, 'current').mockReturnValue(pending.promise)
    const { result, unmount } = renderHook(() => useGeolocation())

    let call: Promise<Coordinates | null> = Promise.resolve(null)
    act(() => {
      call = result.current.locate()
    })
    unmount()
    pending.resolve(right({ latitude: 1, longitude: 2 }))

    await expect(call).resolves.toBeNull()
  })
})
