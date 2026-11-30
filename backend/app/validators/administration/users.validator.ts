import {
  ACTIVE_STATUSES,
  ADMINISTRATION_USER_SORT_COLUMNS,
  PLATFORM_ROLES,
} from '@maiyu/shared'

import { Rule, vine } from '#core/validator'
import type { Infer } from '#core/validator'

/**
 * The accounts as the platform's staff manages them (DECISIONS.md #953), the pair of
 * `shared/src/validators/administration/users.validator.ts`. Who may grant which role, and on which
 * account, is `UserPolicy`'s: the validator only says the shape.
 */
export const AdministrationUserPaginateValidator = vine.create({
  ...Rule.paginationFields(),
  ...Rule.trashedField(),
  platformRole: vine.enum(PLATFORM_ROLES).optional(),
  status: vine.enum(ACTIVE_STATUSES).optional(),
  ...Rule.sortFields(ADMINISTRATION_USER_SORT_COLUMNS),
})

const CONTACT = ['email', 'phone'] as const

/** The e-mail or the phone, at least one: an account with neither has no way in. */
export const AdministrationUserCreateValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  email: Rule.email().use(Rule.atLeastOneOf(CONTACT)).optional(),
  phone: Rule.phone().use(Rule.atLeastOneOf(CONTACT)).optional(),
  password: Rule.password(),
  platformRole: vine.enum(PLATFORM_ROLES).optional(),
})

const CHANGES = ['name', 'email', 'phone', 'platformRole', 'status'] as const

/** "At least one change", as a rule on each field. */
const oneChange = () => Rule.atLeastOneOf(CHANGES)

/**
 * No password field: nobody changes another account's password (DECISIONS.md #953). Each field may
 * be missing (leave alone) and never `null` (`Rule.notNull()`, as `Rule.partial()` marks them).
 */
export const AdministrationUserUpdateValidator = vine.create({
  name: vine
    .string()
    .trim()
    .minLength(1)
    .maxLength(120)
    .use(oneChange())
    .use(Rule.notNull())
    .optional(),
  email: Rule.email().use(oneChange()).use(Rule.notNull()).optional(),
  phone: Rule.phone().use(oneChange()).use(Rule.notNull()).optional(),
  platformRole: vine
    .enum(PLATFORM_ROLES)
    .use(oneChange())
    .use(Rule.notNull())
    .optional(),
  status: vine
    .enum(ACTIVE_STATUSES)
    .use(oneChange())
    .use(Rule.notNull())
    .optional(),
  ...Rule.identifierParams(),
})

/** The status of many accounts, up to `Rule.BULK_IDS_MAX` ids (DECISIONS.md #955). */
export const AdministrationUserBulkUpdateValidator = vine.create({
  ids: Rule.bulkIds(),
  status: vine.enum(ACTIVE_STATUSES),
})

export type AdministrationUserPaginatePayload = Infer<
  typeof AdministrationUserPaginateValidator
>
export type AdministrationUserCreatePayload = Infer<
  typeof AdministrationUserCreateValidator
>
export type AdministrationUserUpdatePayload = Infer<
  typeof AdministrationUserUpdateValidator
>
export type AdministrationUserBulkUpdatePayload = Infer<
  typeof AdministrationUserBulkUpdateValidator
>
