import { PROJECT_CITIES } from '#database/data/cities.project'

/** A city the seed creates: the fields of the `cities` table the owner's CRUD also takes. */
export type SeedCity = {
  readonly name: string
  readonly state: string
  readonly slug: string
  readonly timeZone: string
  readonly latitude: number
  readonly longitude: number
  readonly south: number
  readonly west: number
  readonly north: number
  readonly east: number
  /** The city `/` opens for a visitor who has none (DECISIONS.md #845); at most one. */
  readonly isDefault?: boolean
}

/**
 * The cities the platform is born with (DECISIONS.md #390): the project's list, `cities.project.ts`
 * (DECISIONS.md #849). Others enter through the owner's CRUD, never here. The kit's own specs do not
 * read this list: they build their cities in `tests/tenants-fixtures.ts`, so a project changes its
 * towns without breaking them.
 */
export const SEED_CITIES: ReadonlyArray<SeedCity> = PROJECT_CITIES
