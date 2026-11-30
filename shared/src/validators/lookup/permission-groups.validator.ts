import { Rule, z } from '../../validator.js'

/**
 * What `GET /lookup/permission-groups` accepts (DECISIONS.md #1225): the page and a search, which
 * reads the name and the slug of the live groups. No `trashed`: an archived group is never handed
 * to an account.
 */
export const LookupPermissionGroupPaginateValidator = z.object({
  ...Rule.paginationFields(),
})

export type LookupPermissionGroupPaginatePayload = z.infer<
  typeof LookupPermissionGroupPaginateValidator
>
