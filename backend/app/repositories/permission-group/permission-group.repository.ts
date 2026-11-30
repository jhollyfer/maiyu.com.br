import type {
  ADMINISTRATION_PERMISSION_GROUP_SORT_COLUMNS,
  Either,
  Paginated,
  TrashedMode,
} from '@maiyu/shared'

import type { PageCriteria } from '#core/page-criteria'
import type { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import type { PermissionGroupSlugTaken } from '#domain/permission-group/permission-group.errors'

/** The listing of groups: the search reads the name and the slug. */
export type PermissionGroupListCriteria = PageCriteria<
  (typeof ADMINISTRATION_PERMISSION_GROUP_SORT_COLUMNS)[number]
> & {
  readonly trashed?: TrashedMode
}

/**
 * The permission groups as who manages them reads and writes them (`_standards/backend.md` §4.14,
 * DECISIONS.md #1165), by intent (`_standards/domain.md` §5.1). The capability read of each request
 * and the seed's writes are `PermissionRepository`'s; here is the aggregate of the groups screen and
 * the groups of an account.
 *
 * A group grants only slugs of the catalog: a stored slug the code dropped is left out of the entity
 * on every read, and a write keeps the grants equal to the entity's permissions. `granted_by_default`
 * (what the seed granted once) is never touched here, so a permission revoked on the screen stays
 * revoked at the next deploy.
 */
export abstract class PermissionGroupRepository {
  abstract paginate(
    criteria: PermissionGroupListCriteria,
  ): Promise<Paginated<PermissionGroup>>

  /** The live group; an archived one reads as absent. */
  abstract findById(id: string): Promise<PermissionGroup | null>

  /** The group on the side of the trash `trashed` names (`TrashStore`, `_standards/backend.md` §4.8). */
  abstract findWritable(
    id: string,
    trashed: TrashedMode,
  ): Promise<PermissionGroup | null>

  /** The live groups among `ids`, in no promised order; an id that matches none is left out. */
  abstract findManyWritable(
    ids: ReadonlyArray<string>,
  ): Promise<PermissionGroup[]>

  /**
   * Serializes every change of what accounts may do until the unit of work in progress ends
   * (DECISIONS.md #1169, #1170): a second change, of the same session or of another manager, waits
   * here and then reads what the first one committed. Whoever changes what a group grants, sends a
   * group to the trash or changes the groups of an account calls it first, and only then reads
   * `heldBy` and the groups, judges and writes, all in the same unit of work. One lock for all of
   * them, and not one per account: two managers that clear each other's group at once touch
   * neither the same account nor the same group, and only a lock both take puts one after the
   * other. Outside a unit of work the lock would be released at once and protect nothing, so it is
   * a defect and throws.
   */
  abstract lockForChange(): Promise<void>

  /** The live groups the account is in, by name: what its capability is the union of. */
  abstract heldBy(userId: string): Promise<PermissionGroup[]>

  /**
   * Writes the group and makes its grants equal to its permissions, together. The conflict is the
   * slug of another live group (`permission_groups_slug_alive_key`): at the create, and at the
   * unarchive of a group whose slug was taken while it was in the trash; nothing is written then.
   */
  abstract save(
    group: PermissionGroup,
  ): Promise<Either<PermissionGroupSlugTaken, void>>

  /** Deletes for good, grants and memberships with it; `false` when no row went. */
  abstract delete(group: PermissionGroup): Promise<boolean>

  /**
   * Makes the live groups of the account exactly `groups`, together: it leaves the others and joins
   * these. A membership in an archived group is left as it is, so the group brings its members back
   * if it is restored.
   */
  abstract assign(
    userId: string,
    groups: ReadonlyArray<PermissionGroup>,
  ): Promise<void>
}
