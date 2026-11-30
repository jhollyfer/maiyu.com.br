import { PERMISSIONS } from '../../enums/permission.js'
import { Rule, z } from '../../validator.js'

/** Which columns the groups listing can be sorted by, beside the validator that reads them. */
export const ADMINISTRATION_PERMISSION_GROUP_SORT_COLUMNS = [
  'name',
  'createdAt',
] as const

/**
 * The ceilings of the group's texts, the columns' own (`permission_groups`, migration
 * `1700000000180`): one number for both validators and the screen, so a text the form accepts
 * never meets a database error.
 */
export const PERMISSION_GROUP_NAME_MAX_LENGTH = 120
export const PERMISSION_GROUP_SLUG_MAX_LENGTH = 64
export const PERMISSION_GROUP_DESCRIPTION_MAX_LENGTH = 255

/**
 * The permissions a group grants: slugs of the catalog, in any order. A list longer than the catalog
 * repeats a slug by force, so the catalog's size is the ceiling; a repeated slug counts once.
 */
const permissions = () => z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length)

const name = () =>
  z.string().trim().min(1).max(PERMISSION_GROUP_NAME_MAX_LENGTH)

/**
 * What `GET /administration/permission-groups` accepts in the query: the text search reads the name
 * and the slug, and `trashed` opens the trash.
 */
export const AdministrationPermissionGroupPaginateValidator = z.object({
  ...Rule.paginationFields(),
  ...Rule.trashedField(),
  ...Rule.sortFields(ADMINISTRATION_PERMISSION_GROUP_SORT_COLUMNS),
})

/**
 * What `POST /administration/permission-groups` receives (DECISIONS.md #1165). The slug is the
 * group's fixed handle, unique among the live groups and never edited afterwards; it is not a URL
 * segment, so the reserved segments of `Rule.slug()` do not apply. The API refuses with `403` a
 * permission the session does not hold itself (the grant ceiling).
 */
export const AdministrationPermissionGroupCreateValidator = z.object({
  name: name(),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(PERMISSION_GROUP_SLUG_MAX_LENGTH)
    .regex(Rule.SLUG),
  description: Rule.optionalText(PERMISSION_GROUP_DESCRIPTION_MAX_LENGTH),
  permissions: permissions(),
})

/**
 * What `PUT /administration/permission-groups/:id` receives: the whole group as the form holds it,
 * without the slug. The permissions replace the ones the group grants.
 */
export const AdministrationPermissionGroupUpdateValidator = z.object({
  name: name(),
  description: Rule.optionalText(PERMISSION_GROUP_DESCRIPTION_MAX_LENGTH),
  permissions: permissions(),
})

/**
 * What `PATCH /administration/permission-groups/bulk-archive` receives. The API skips every group the
 * single `archive` would refuse and answers how many went to the trash. The ceiling is
 * `Rule.BULK_IDS_MAX`.
 */
export const AdministrationPermissionGroupBulkArchiveValidator = z.object({
  ids: Rule.bulkIds(),
})

export type AdministrationPermissionGroupPaginatePayload = z.infer<
  typeof AdministrationPermissionGroupPaginateValidator
>
export type AdministrationPermissionGroupCreatePayload = z.infer<
  typeof AdministrationPermissionGroupCreateValidator
>
export type AdministrationPermissionGroupUpdatePayload = z.infer<
  typeof AdministrationPermissionGroupUpdateValidator
>
export type AdministrationPermissionGroupBulkArchivePayload = z.infer<
  typeof AdministrationPermissionGroupBulkArchiveValidator
>
