/**
 * The account's role above the tenants (DECISIONS.md #390). `OWNER` runs the platform: the city
 * catalog and the overview of every tenant. `ADMINISTRATOR` is the platform's staff (DECISIONS.md #404):
 * it does the platform's own back-office work and nothing else; the
 * catalog, the tenants, the members and the API documentation stay the owner's. `USER` is everyone else, whose access to a tenant is a
 * membership with a `USER_ROLE`. Kit enum, the same literals as the `users` migration.
 */
export const PLATFORM_ROLE = {
  OWNER: 'OWNER',
  ADMINISTRATOR: 'ADMINISTRATOR',
  USER: 'USER',
} as const

export type PlatformRole = (typeof PLATFORM_ROLE)[keyof typeof PLATFORM_ROLE]

export const PLATFORM_ROLES = Object.values(PLATFORM_ROLE)

/** The roles of the platform's staff: the work that is the platform's own, not a tenant's. */
export const PLATFORM_STAFF_ROLES: ReadonlyArray<PlatformRole> = [
  PLATFORM_ROLE.OWNER,
  PLATFORM_ROLE.ADMINISTRATOR,
]

/**
 * The order of the platform roles (DECISIONS.md #953): an account manages only the accounts below
 * its own role and grants only a role below its own. The owner manages the staff and everyone else,
 * the staff manages everyone else, and nobody reaches the owner through the API: the owner comes
 * from the seeder. The panel reads it to offer only the roles the session may grant.
 */
export const PLATFORM_ROLE_RANK = {
  OWNER: 2,
  ADMINISTRATOR: 1,
  USER: 0,
} as const satisfies Record<PlatformRole, number>
