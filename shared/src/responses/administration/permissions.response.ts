import { PERMISSIONS } from '../../enums/permission.js'
import { z } from '../../validator.js'

/**
 * The catalog as the groups form reads it (DECISIONS.md #1165): the areas in the screen's order
 * (`PermissionCatalog.areas`, with "other" for a slug no area lists) and, for each permission,
 * whether the session may grant it. `grantable` is the server's answer to the grant ceiling: the
 * screen disables the rest and never works it out by itself.
 */
export const AdministrationPermissionsResponse = z.object({
  areas: z.array(
    z.object({
      id: z.string(),
      permissions: z.array(
        z.object({
          slug: z.enum(PERMISSIONS),
          grantable: z.boolean(),
        }),
      ),
    }),
  ),
})

export type AdministrationPermissionsResponse = z.infer<
  typeof AdministrationPermissionsResponse
>
