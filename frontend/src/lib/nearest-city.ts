import type { Coordinates } from '#/lib/geolocation'

type CityCenter = Coordinates & { readonly slug: string }

const EARTH_RADIUS_KM = 6371

/**
 * The city of the catalog closest to a position, by the centre each one carries
 * (`cities.latitude` and `cities.longitude`), for the "usar minha localização" of the city filter.
 * Great-circle distance (haversine): the cities are far apart and few, so the straight formula is
 * exact enough and needs no library. A position far from every city still answers the nearest one:
 * the filter is a convenience the visitor can change, not a claim that they are there.
 */
export class NearestCity {
  /** The slug of the nearest city, `null` when the list is empty; the first wins a tie. */
  static of(
    position: Coordinates,
    cities: ReadonlyArray<CityCenter>,
  ): string | null {
    let nearest: string | null = null
    let shortest = Number.POSITIVE_INFINITY
    for (const city of cities) {
      const distance = NearestCity.distanceKm(position, city)
      if (distance < shortest) {
        shortest = distance
        nearest = city.slug
      }
    }

    return nearest
  }

  static distanceKm(from: Coordinates, to: Coordinates): number {
    const radians = (degrees: number): number => (degrees * Math.PI) / 180
    const deltaLatitude = radians(to.latitude - from.latitude)
    const deltaLongitude = radians(to.longitude - from.longitude)
    const a =
      Math.sin(deltaLatitude / 2) ** 2 +
      Math.cos(radians(from.latitude)) *
        Math.cos(radians(to.latitude)) *
        Math.sin(deltaLongitude / 2) ** 2

    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))
  }
}
