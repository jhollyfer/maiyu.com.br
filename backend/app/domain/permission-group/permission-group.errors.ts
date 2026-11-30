import type { Permission } from '@maiyu/shared'

/**
 * Why a manager may not write a group or the groups of an account, as a fact
 * (`_standards/domain.md` §2, DECISIONS.md #1165): no HTTP status or screen text, the policy and the
 * use case translate each one.
 *
 * - `PERMISSION_GROUP_CEILING`: the grant ceiling. The group holds, or would hold, a permission the
 *   manager does not hold itself; `permissions` names them, sorted.
 * - `PERMISSION_GROUP_SELF_LOCK`: the change would take from the manager's own account the
 *   management permissions in `permissions`, with nobody left to give them back.
 * - `PERMISSION_GROUP_SYSTEM`: the group is the seed's. It is never archived: an archived system
 *   group is born again at the next deploy with another id, with no member (DECISIONS.md #1070).
 */
export type PermissionGroupCeiling = {
  readonly code: 'PERMISSION_GROUP_CEILING'
  readonly permissions: ReadonlyArray<Permission>
}
export type PermissionGroupSelfLock = {
  readonly code: 'PERMISSION_GROUP_SELF_LOCK'
  readonly permissions: ReadonlyArray<Permission>
}
export type PermissionGroupSystem = { readonly code: 'PERMISSION_GROUP_SYSTEM' }
/**
 * The group is the one whoever signs up through the public route is born in (`SIGN_UP_GROUP`), and
 * the change would give it the management permissions in `permissions`: every public sign-up would
 * manage groups or accounts (DECISIONS.md #1168). Refused for everyone, the platform owner too.
 */
export type PermissionGroupSignUp = {
  readonly code: 'PERMISSION_GROUP_SIGN_UP'
  readonly permissions: ReadonlyArray<Permission>
}

export type PermissionGroupRefusal =
  | PermissionGroupCeiling
  | PermissionGroupSelfLock
  | PermissionGroupSystem
  | PermissionGroupSignUp

/** The trash facts of the group (`Trash`, `_standards/backend.md` §4.8). */
export type PermissionGroupAlreadyArchived = {
  readonly code: 'PERMISSION_GROUP_ALREADY_ARCHIVED'
}
export type PermissionGroupNotArchived = {
  readonly code: 'PERMISSION_GROUP_NOT_ARCHIVED'
}

/**
 * Another live group already holds the slug (`permission_groups_slug_alive_key`): at the create, and
 * at the unarchive of a group whose slug was taken while it was in the trash.
 */
export type PermissionGroupSlugTaken = {
  readonly code: 'PERMISSION_GROUP_SLUG_TAKEN'
}
