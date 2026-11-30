/**
 * The project's permissions (`_standards/backend.md` §4.14, DECISIONS.md #1050). It is the
 * project's file (KIT.md §3.4): the sync creates this skeleton when it is missing and never
 * overwrites it, because the kit reads the names (`permission.ts` joins them to the kit's catalog
 * in `PERMISSION`) but the permissions themselves are the product's. Empty in the kit, so a project
 * starts with the kit's catalog alone.
 *
 * A slug is `<RESOURCE>_<ACTION>` in capitals, the value equal to the key, with `_OWN` at the end
 * when it reaches only the account's own records; a slug the kit already has is refused by the kit's
 * test (`PermissionCatalog.duplicates`). The label and the description are i18n
 * (`permission_<slug>` in `messages/<locale>.json`), never a column. A filled-in example:
 *
 *   PROJECT_PERMISSION = {
 *     NOTICES_MANAGE: 'NOTICES_MANAGE',
 *     NOTICES_MANAGE_OWN: 'NOTICES_MANAGE_OWN',
 *     NOTICES_DELETE: 'NOTICES_DELETE',
 *   } as const
 *
 *   PROJECT_PERMISSION_AREAS = [
 *     { id: 'content', slugs: [PROJECT_PERMISSION.NOTICES_MANAGE, PROJECT_PERMISSION.NOTICES_MANAGE_OWN, PROJECT_PERMISSION.NOTICES_DELETE] },
 *   ] as const
 *
 * The kit's tests never quote a member of this object (they read `PERMISSIONS` or
 * `KIT_PERMISSION`): the members are the product's (DECISIONS.md #416).
 */
export const PROJECT_PERMISSION = {} as const

/**
 * The order and the grouping of the project's permissions on the groups screen, after the kit's
 * areas. The area's label is i18n (`permission_area_<id>`); a slug left out of every area falls into
 * "Other" and never disappears from the screen.
 */
export const PROJECT_PERMISSION_AREAS = [] as const
