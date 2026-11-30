import { z } from '../../validator.js'

/**
 * An item of the account picker (DECISIONS.md #954): the id and the name, nothing else. The e-mail,
 * the phone, the role and the status stay in the staff's listing, behind its own permission.
 */
export const LookupUserResponse = z.object({
  id: z.uuid(),
  name: z.string(),
})

export type LookupUserResponse = z.infer<typeof LookupUserResponse>
