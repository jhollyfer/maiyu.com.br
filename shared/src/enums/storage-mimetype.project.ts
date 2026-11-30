import type { StorageType } from './storage-signature.js'

/**
 * The file types the project accepts besides the kit's (`_standards/backend.md` §5.4,
 * DECISIONS.md #1106). It is the project's file (KIT.md §3.4): the sync creates this skeleton when
 * it is missing and never overwrites it. Empty in the kit, so a project starts with the kit's
 * allowlist alone (`KIT_STORAGE_TYPES` in `storage-mimetype.ts`, which joins the two).
 *
 * Every type brings its signature, the bytes the object must start with, or the family it belongs
 * to (`STORAGE_SIGNATURE_FAMILY`): the `complete` of the upload reads the stored object and refuses
 * the one that does not match, so a type without a signature could never be confirmed. The kit's
 * test (`storage-mimetype.test.ts`, `StorageTypeCatalog.problems`) fails a type without one, an
 * active type (HTML, SVG, XML, JavaScript: the browser would run it from the storage origin), a
 * type the kit already has and a malformed name or extension. A filled-in example:
 *
 *   import { STORAGE_SIGNATURE_FAMILY, Signature } from './storage-signature.js'
 *
 *   PROJECT_STORAGE_TYPES = {
 *     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
 *       extension: 'xlsx',
 *       signature: STORAGE_SIGNATURE_FAMILY.ZIP,
 *     },
 *     'image/bmp': { extension: 'bmp', signature: [[Signature.ascii('BM')]] },
 *   } as const satisfies Readonly<Record<string, StorageType>>
 *
 * The import is from `./storage-signature.js`, never from `./storage-mimetype.js`: that module
 * imports this one, and the cycle would read the family before it exists.
 */
export const PROJECT_STORAGE_TYPES = {} as const satisfies Readonly<
  Record<string, StorageType>
>
