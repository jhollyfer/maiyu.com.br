import { ACTIVE_STATUSES } from '../../enums/active-status.js'
import { PLATFORM_ROLES } from '../../enums/platform-role.js'
import { z } from '../../validator.js'

const date = () => z.iso.datetime({ offset: true })

/**
 * An account as the platform's staff reads it (DECISIONS.md #953): an allowlist, so the password and
 * its hash are not a field here. `deletedAt` is the instant it went to the trash, `null` when live.
 */
export const AdministrationUserResponse = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  platformRole: z.enum(PLATFORM_ROLES),
  status: z.enum(ACTIVE_STATUSES),
  createdAt: date(),
  updatedAt: date().nullable(),
  deletedAt: date().nullable(),
})

/** What a bulk change answers: how many accounts changed; the skipped ones are not counted. */
export const AdministrationUserBulkUpdateResponse = z.object({
  modified: z.number().int().min(0),
})

export type AdministrationUserResponse = z.infer<
  typeof AdministrationUserResponse
>
export type AdministrationUserBulkUpdateResponse = z.infer<
  typeof AdministrationUserBulkUpdateResponse
>
