// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Geolocate } from '#/lib/geolocation'
import { m } from '#/paraglide/messages'
import { left, right } from '@maiyu/shared'

import { useLocateCity } from './use-locate-city'

afterEach(() => {
  vi.restoreAllMocks()
})

const CITIES = [
  { slug: 'benjamin-constant', latitude: -4.3833, longitude: -70.0333 },
  { slug: 'tabatinga', latitude: -4.2536, longitude: -69.9378 },
]

describe('useLocateCity', () => {
  it('asks for nothing on mount: no permission prompt before a click', () => {
    const current = vi.spyOn(Geolocate, 'current')

    const { result } = renderHook(() =>
      useLocateCity({ cities: CITIES, onPick: vi.fn() }),
    )

    expect(current).not.toHaveBeenCalled()
    expect(result.current.notice).toBeNull()
    expect(result.current.locating).toBe(false)
  })

  it('picks the city with the closest centre', async () => {
    vi.spyOn(Geolocate, 'current').mockResolvedValue(
      right({ latitude: -4.25, longitude: -69.94 }),
    )
    const onPick = vi.fn()
    const { result } = renderHook(() =>
      useLocateCity({ cities: CITIES, onPick }),
    )

    await act(async () => {
      await result.current.locate()
    })

    expect(onPick).toHaveBeenCalledExactlyOnceWith('tabatinga')
  })

  it.each([
    ['denied', m.kit_city_locate_denied()],
    ['unavailable', m.kit_city_locate_unavailable()],
    ['timeout', m.kit_city_locate_unavailable()],
    ['unsupported', m.kit_city_locate_unavailable()],
  ] as const)(
    'a %s reading picks nothing and sets the notice',
    async (failure, text) => {
      vi.spyOn(Geolocate, 'current').mockResolvedValue(left(failure))
      const onPick = vi.fn()
      const { result } = renderHook(() =>
        useLocateCity({ cities: CITIES, onPick }),
      )

      await act(async () => {
        await result.current.locate()
      })

      expect(onPick).not.toHaveBeenCalled()
      expect(result.current.notice).toBe(text)
    },
  )

  it('with an empty catalog there is no city to pick', async () => {
    vi.spyOn(Geolocate, 'current').mockResolvedValue(
      right({ latitude: 0, longitude: 0 }),
    )
    const onPick = vi.fn()
    const { result } = renderHook(() => useLocateCity({ cities: [], onPick }))

    await act(async () => {
      await result.current.locate()
    })

    expect(onPick).not.toHaveBeenCalled()
  })
})
