import {
  ADMINISTRATION_PERMISSION_GROUP_SORT_COLUMNS,
  PERMISSIONS,
  PERMISSION_GROUP_DESCRIPTION_MAX_LENGTH,
  PERMISSION_GROUP_NAME_MAX_LENGTH,
  PERMISSION_GROUP_SLUG_MAX_LENGTH,
  Rule as SharedRule,
} from '@maiyu/shared'

import { Rule, vine } from '#core/validator'
import type { Infer } from '#core/validator'

/**
 * The permission groups as who holds `GROUPS_MANAGE` manages them (DECISIONS.md #1165), the pair of
 * `shared/src/validators/administration/permission-groups.validator.ts`. Which permission the
 * session may grant and which group it may touch is the entity's (`PermissionGroup`): the validator
 * only says the shape. A repeated slug in `permissions` counts once (the entity keeps a set), so
 * the list has no `distinct()`, which the Zod pair could not mirror.
 *
 * Array of a closed list: _doc-lib/vinejs.md#types/array, https://vinejs.dev/docs/types/array.
 */
export const AdministrationPermissionGroupPaginateValidator = vine.create({
  ...Rule.paginationFields(),
  ...Rule.trashedField(),
  ...Rule.sortFields(ADMINISTRATION_PERMISSION_GROUP_SORT_COLUMNS),
})

/** Fresh nodes on each call: a VineJS node reused between validators leaks its rules. */
const groupFields = () => ({
  name: vine
    .string()
    .trim()
    .minLength(1)
    .maxLength(PERMISSION_GROUP_NAME_MAX_LENGTH),
  description: Rule.optionalText(PERMISSION_GROUP_DESCRIPTION_MAX_LENGTH),
  permissions: vine.array(vine.enum(PERMISSIONS)).maxLength(PERMISSIONS.length),
})

/** The slug is the group's fixed handle, not a URL segment: no reserved word (`Rule.slug()`). */
export const AdministrationPermissionGroupCreateValidator = vine.create({
  ...groupFields(),
  slug: vine
    .string()
    .trim()
    .minLength(1)
    .maxLength(PERMISSION_GROUP_SLUG_MAX_LENGTH)
    .regex(SharedRule.SLUG),
})

/** The whole group as the form holds it, without the slug, which never changes. */
export const AdministrationPermissionGroupUpdateValidator = vine.create({
  ...groupFields(),
  ...Rule.identifierParams(),
})

/** The groups to send to the trash at once, up to `Rule.BULK_IDS_MAX` ids. */
export const AdministrationPermissionGroupBulkArchiveValidator = vine.create({
  ids: Rule.bulkIds(),
})

export type AdministrationPermissionGroupPaginatePayload = Infer<
  typeof AdministrationPermissionGroupPaginateValidator
>
export type AdministrationPermissionGroupCreatePayload = Infer<
  typeof AdministrationPermissionGroupCreateValidator
>
export type AdministrationPermissionGroupUpdatePayload = Infer<
  typeof AdministrationPermissionGroupUpdateValidator
>
export type AdministrationPermissionGroupBulkArchivePayload = Infer<
  typeof AdministrationPermissionGroupBulkArchiveValidator
>
