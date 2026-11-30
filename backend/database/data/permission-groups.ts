import type { Permission } from '@maiyu/shared'

import {
  PROJECT_PERMISSION_GROUPS,
  SIGN_UP_GROUP,
} from '#database/data/permission-groups.project'

/** A system group the seed creates: its fixed slug, its first name and its default permissions. */
export type SeedPermissionGroup = {
  readonly slug: string
  readonly name: string
  readonly permissions: 'all' | ReadonlyArray<Permission>
}

/**
 * The groups the platform is born with (DECISIONS.md #1050): the project's list,
 * `permission-groups.project.ts`. Others enter through the groups screen, never here. The kit's own
 * specs do not read this list: they build their groups in `tests/permission-fixtures.ts`.
 */
export const SEED_PERMISSION_GROUPS: ReadonlyArray<SeedPermissionGroup> =
  PROJECT_PERMISSION_GROUPS

/**
 * The project's sign-up group and the list it has to be in (DECISIONS.md #1070), as the container
 * hands them to `PermissionRepository` and to the seed: the project's `SIGN_UP_GROUP` and its groups.
 * Nobody passes a slug to the repository, so the sign-up route cannot put an account in another
 * group. A class, like `TenantConfig`, so a spec hands its own with `container.swap` and never
 * reads the project's list.
 */
export class SignUpGroupConfig {
  constructor(
    readonly slug: string | null = SIGN_UP_GROUP,
    readonly groups: ReadonlyArray<SeedPermissionGroup> = PROJECT_PERMISSION_GROUPS,
  ) {}
}
