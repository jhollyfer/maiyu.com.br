import {
  PROJECT_PERMISSION,
  PROJECT_PERMISSION_AREAS,
} from './permission.project.js'

export { PROJECT_PERMISSION, PROJECT_PERMISSION_AREAS }

/**
 * The kit's permissions (`_standards/backend.md` §4.14, DECISIONS.md #1050): what an account may do,
 * granted through the groups it belongs to and read from the database on every request, never from
 * the token. Kit enum: the project adds its own in `permission.project.ts`. The label and the
 * description are i18n (`kit_permission_<slug>`), never a column.
 */
export const KIT_PERMISSION = {
  USERS_MANAGE: 'USERS_MANAGE',
  GROUPS_MANAGE: 'GROUPS_MANAGE',
  AUDIT_LOGS_READ: 'AUDIT_LOGS_READ',
  STORAGES_MANAGE: 'STORAGES_MANAGE',
} as const

/** The kit's areas of the groups screen, in order; the label is i18n (`kit_permission_area_<id>`). */
export const KIT_PERMISSION_AREAS = [
  {
    id: 'access',
    slugs: [KIT_PERMISSION.USERS_MANAGE, KIT_PERMISSION.GROUPS_MANAGE],
  },
  {
    id: 'records',
    slugs: [KIT_PERMISSION.AUDIT_LOGS_READ, KIT_PERMISSION.STORAGES_MANAGE],
  },
] as const

/** The whole catalog: the kit's and the project's. A repeated slug fails the kit's test. */
export const PERMISSION = { ...KIT_PERMISSION, ...PROJECT_PERMISSION } as const

export type Permission = (typeof PERMISSION)[keyof typeof PERMISSION]

export const PERMISSIONS = Object.values(PERMISSION)

/** One area of the groups screen: an id (the i18n key) and its slugs, in order. */
export type PermissionArea = {
  readonly id: string
  readonly slugs: ReadonlyArray<Permission>
}

/** The id of the area that gathers the slugs no area lists. */
export const PERMISSION_OTHER_AREA = 'other'

const AREAS: ReadonlyArray<PermissionArea> = [
  ...KIT_PERMISSION_AREAS,
  ...PROJECT_PERMISSION_AREAS,
]

const KNOWN: ReadonlySet<string> = new Set<string>(PERMISSIONS)

/**
 * The rules over the catalog, for both sides: the groups screen, the seeder and the tests read
 * them here, never rewrite them.
 */
export class PermissionCatalog {
  /** `<RESOURCE>_<ACTION>` in capitals: letters and digits in words joined by `_`. */
  static readonly SLUG = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/

  /**
   * The names (key or value) that more than one catalog declares, sorted. The spread in
   * `PERMISSION` would keep the last one in silence, so the kit's test requires an empty list.
   */
  static duplicates(
    ...catalogs: ReadonlyArray<Readonly<Record<string, string>>>
  ): Array<string> {
    const seen = new Map<string, number>()
    for (const catalog of catalogs) {
      const names = new Set([
        ...Object.keys(catalog),
        ...Object.values(catalog),
      ])
      for (const name of names) seen.set(name, (seen.get(name) ?? 0) + 1)
    }
    return [...seen]
      .filter(([, count]) => count > 1)
      .map(([name]) => name)
      .toSorted()
  }

  /** The keys whose value differs from the key or breaks the `SLUG` convention, sorted. */
  static malformed(catalog: Readonly<Record<string, string>>): Array<string> {
    return Object.entries(catalog)
      .filter(
        ([key, value]) => key !== value || !PermissionCatalog.SLUG.test(value),
      )
      .map(([key]) => key)
      .toSorted()
  }

  /** Narrows a text from outside (a query string, a stored row) to a slug of the catalog. */
  static isPermission(value: string): value is Permission {
    return KNOWN.has(value)
  }

  /**
   * The areas of the groups screen: the kit's, then the project's, then "Other" with every slug
   * no area lists (only when there is one), so a new slug never disappears from the screen.
   */
  static areas(): ReadonlyArray<PermissionArea> {
    const listed = new Set<Permission>(AREAS.flatMap((area) => area.slugs))
    const other = PERMISSIONS.filter((permission) => !listed.has(permission))
    if (other.length === 0) return AREAS
    return [...AREAS, { id: PERMISSION_OTHER_AREA, slugs: other }]
  }
}
