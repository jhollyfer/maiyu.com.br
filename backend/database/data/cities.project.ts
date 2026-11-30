/**
 * The cities this project is born with (DECISIONS.md #390, #849). The project's file: the sync creates
 * it from this model when it is missing and never overwrites it, because the towns are the product's.
 * The kit reads it through `SEED_CITIES` (`database/data/cities.ts`) and `CitySeeder` seeds it.
 *
 * `isDefault: true` marks the city `/` opens for a visitor who has none (DECISIONS.md #845); mark at
 * most one, the database refuses two. The seed never moves the mark of a catalog that already has a
 * default: the owner changes it in the panel. The center is the town's; the box is the urban area the
 * map opens on and the geographic checks accept, not the municipality. The three towns of the Alto
 * Solimões frontier keep the Acre clock (UTC-5), the `America/Eirunepe` zone of the IANA database.
 */
export const PROJECT_CITIES = [
  {
    name: 'Benjamin Constant',
    state: 'AM',
    slug: 'benjamin-constant',
    isDefault: true,
    timeZone: 'America/Eirunepe',
    latitude: -4.3831,
    longitude: -70.0311,
    south: -4.4,
    west: -70.06,
    north: -4.36,
    east: -70.0,
  },
  {
    name: 'Atalaia do Norte',
    state: 'AM',
    slug: 'atalaia-do-norte',
    timeZone: 'America/Eirunepe',
    latitude: -4.3717,
    longitude: -70.1917,
    south: -4.39,
    west: -70.21,
    north: -4.35,
    east: -70.17,
  },
  {
    name: 'Tabatinga',
    state: 'AM',
    slug: 'tabatinga',
    timeZone: 'America/Eirunepe',
    latitude: -4.2525,
    longitude: -69.9383,
    south: -4.28,
    west: -69.97,
    north: -4.21,
    east: -69.9,
  },
] as const
