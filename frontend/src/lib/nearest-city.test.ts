import { describe, expect, it } from 'vitest'

import { NearestCity } from './nearest-city'

const CITIES = [
  { slug: 'benjamin-constant', latitude: -4.3833, longitude: -70.0333 },
  { slug: 'tabatinga', latitude: -4.2536, longitude: -69.9378 },
  { slug: 'manaus', latitude: -3.119, longitude: -60.0217 },
]

describe('NearestCity.of', () => {
  it('picks the city whose centre is closest', () => {
    expect(NearestCity.of({ latitude: -4.26, longitude: -69.94 }, CITIES)).toBe(
      'tabatinga',
    )
    expect(NearestCity.of({ latitude: -3.1, longitude: -60 }, CITIES)).toBe(
      'manaus',
    )
  })

  it('still answers the nearest when the visitor is far from all of them', () => {
    // Paris: the catalog's easternmost centre is the closest one.
    expect(NearestCity.of({ latitude: 48.85, longitude: 2.35 }, CITIES)).toBe(
      'manaus',
    )
  })

  it('answers null for an empty catalog and the first on a tie', () => {
    expect(NearestCity.of({ latitude: 0, longitude: 0 }, [])).toBeNull()
    expect(
      NearestCity.of({ latitude: 0, longitude: 0 }, [
        { slug: 'a', latitude: 1, longitude: 0 },
        { slug: 'b', latitude: -1, longitude: 0 },
      ]),
    ).toBe('a')
  })
})

describe('NearestCity.distanceKm', () => {
  it('is zero at the same point and about 111 km per degree of latitude', () => {
    const origin = { latitude: 0, longitude: 0 }

    expect(NearestCity.distanceKm(origin, origin)).toBe(0)
    expect(
      NearestCity.distanceKm(origin, { latitude: 1, longitude: 0 }),
    ).toBeCloseTo(111.19, 1)
  })
})
