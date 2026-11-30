import { USER_GROUPS_MAX } from '@maiyu/shared'

import { Rule, vine } from '#core/validator'
import type { Infer } from '#core/validator'

/**
 * The groups of one account (DECISIONS.md #1165), the pair of
 * `shared/src/validators/administration/user-groups.validator.ts`: the whole set, which replaces the
 * one the account has. Which group the session may give or take is `PermissionGroup.assignableBy`.
 */
export const AdministrationUserGroupSaveValidator = vine.create({
  groupIds: vine.array(vine.string().uuid()).maxLength(USER_GROUPS_MAX),
  ...Rule.identifierParams(),
})

export type AdministrationUserGroupSavePayload = Infer<
  typeof AdministrationUserGroupSaveValidator
>
