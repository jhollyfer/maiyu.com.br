import { Rule, vine } from '#core/validator'
import type { Infer } from '#core/validator'

/** The group picker (DECISIONS.md #1225), the pair of `shared/src/validators/lookup/permission-groups.validator.ts`. */
export const LookupPermissionGroupPaginateValidator = vine.create({
  ...Rule.paginationFields(),
})

export type LookupPermissionGroupPaginatePayload = Infer<
  typeof LookupPermissionGroupPaginateValidator
>
