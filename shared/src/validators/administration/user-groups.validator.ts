import { z } from '../../validator.js'

/** How many groups one account may be in: the ceiling of the list the screen sends. */
export const USER_GROUPS_MAX = 50

/**
 * What `PUT /administration/users/:id/groups` receives (DECISIONS.md #1165): the whole set of groups
 * of the account, which replaces the one it has; an empty list takes the account out of every group.
 * The API refuses with `403` a change that touches a group above what the session holds (the grant
 * ceiling) or that takes the management from the session's own account. A repeated id counts once.
 */
export const AdministrationUserGroupSaveValidator = z.object({
  groupIds: z.array(z.uuid()).max(USER_GROUPS_MAX),
})

export type AdministrationUserGroupSavePayload = z.infer<
  typeof AdministrationUserGroupSaveValidator
>
