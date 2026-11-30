import { PERMISSIONS } from '../../enums/permission.js'
import { z } from '../../validator.js'

const date = () => z.iso.datetime({ offset: true })

/**
 * A permission group as who manages groups reads it (DECISIONS.md #1165). `system` marks the groups
 * of the seed, which are never archived. `permissions` are the slugs of the catalog it grants,
 * sorted; a stored slug the code dropped is left out. `deletedAt` is the instant it went to the
 * trash, `null` when live.
 */
export const AdministrationPermissionGroupResponse = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  system: z.boolean(),
  permissions: z.array(z.enum(PERMISSIONS)),
  createdAt: date(),
  updatedAt: date().nullable(),
  deletedAt: date().nullable(),
})

/** What the bulk archive answers: how many groups went to the trash; the skipped ones are not counted. */
export const AdministrationPermissionGroupBulkArchiveResponse = z.object({
  modified: z.number().int().min(0),
})

export type AdministrationPermissionGroupResponse = z.infer<
  typeof AdministrationPermissionGroupResponse
>
export type AdministrationPermissionGroupBulkArchiveResponse = z.infer<
  typeof AdministrationPermissionGroupBulkArchiveResponse
>
