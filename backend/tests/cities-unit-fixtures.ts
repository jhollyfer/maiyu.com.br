import { City, type CityFields } from '#domain/city/city.entity'
import { rightOf } from '#tests/either-fixtures'

export const CITY_ID = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b'

/** The id of a second city, for a test with two in the catalog. */
export const OTHER_CITY_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d'

/**
 * A valid city: the box holds the center. Typed by the entity, not by the payload: `isDefault` is
 * optional in the payload (DECISIONS.md #845) and the entity needs it, so the spread into
 * `City.create` stays total.
 */
export const CITY_FIELDS: CityFields = {
  name: 'Benjamin Constant',
  state: 'AM',
  slug: 'benjamin-constant',
  timeZone: 'America/Eirunepe',
  latitude: -4.38,
  longitude: -70.03,
  south: -4.4,
  west: -70.06,
  north: -4.36,
  east: -70.0,
  isDefault: false,
}

/** The city already saved, for update and delete. */
export function savedCity(
  overrides: Partial<CityFields> = {},
  id: string = CITY_ID,
): City {
  return rightOf(
    City.create({
      ...CITY_FIELDS,
      ...overrides,
      id,
      now: new Date('2026-11-11T12:00:00Z'),
    }),
  )
}
