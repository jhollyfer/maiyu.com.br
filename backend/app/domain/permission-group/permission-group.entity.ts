import {
  KIT_PERMISSION,
  PLATFORM_ROLE,
  left,
  right,
  type Either,
  type Permission,
  type PlatformRole,
} from '@maiyu/shared'

import type {
  PermissionGroupAlreadyArchived,
  PermissionGroupCeiling,
  PermissionGroupNotArchived,
  PermissionGroupRefusal,
  PermissionGroupSelfLock,
  PermissionGroupSignUp,
  PermissionGroupSystem,
} from './permission-group.errors.ts'

import { Trash } from '#domain/shared/trash.value-object'

export type PermissionGroupProps = {
  readonly id: string
  /** The fixed handle, unique among the live groups; it never changes after the birth. */
  readonly slug: string
  name: string
  description: string | null
  /** A group of the seed (`permission-groups.project.ts`): never archived. */
  readonly system: boolean
  /** The slugs of the catalog the group grants, each once, sorted. */
  permissions: ReadonlyArray<Permission>
  readonly createdAt: Date
  updatedAt: Date | null
  /** The instant the group went to the trash (`Trash`); `null` is a live group. */
  deletedAt: Date | null
}

/**
 * Who acts on groups: what the grant ceiling and the self-lock read (`Actor` fits). `permissions`
 * is what `auth()` read for the request, the whole catalog for the platform owner; absent holds
 * nothing.
 */
export type GroupManager = {
  readonly id: string
  readonly platformRole: PlatformRole
  readonly permissions?: ReadonlyArray<Permission>
}

/** What the groups form writes: the whole group but its slug. */
export type PermissionGroupEdit = {
  readonly name: string
  readonly description: string | null
  readonly permissions: ReadonlyArray<Permission>
}

/** A group about to be born: what the rules of the birth read. */
export type PermissionGroupDraft = {
  readonly slug: string
  readonly permissions: ReadonlyArray<Permission>
}

/** A change of the groups of one account: the live groups it has and the ones it would have. */
export type GroupAssignment = {
  readonly userId: string
  readonly current: ReadonlyArray<PermissionGroup>
  readonly next: ReadonlyArray<PermissionGroup>
}

/**
 * The permissions that let an account give access back (`_standards/backend.md` §4.14): nobody takes
 * them from its own account, so the last manager does not lock itself out by a click.
 */
const MANAGEMENT: ReadonlyArray<Permission> = [
  KIT_PERMISSION.GROUPS_MANAGE,
  KIT_PERMISSION.USERS_MANAGE,
]

/** What the sign-up rule reads of a group of the project's list: its slug and what it starts with. */
export type SignUpCandidate = {
  readonly slug: string
  readonly permissions: 'all' | ReadonlyArray<Permission>
}

/**
 * A permission group (`_standards/backend.md` §4.14, DECISIONS.md #1050): the client's data, an
 * account holds the union of its groups' permissions.
 *
 * The two rules of who writes groups live here, once, for the policy, the use case that asks again
 * and the bulk action that skips instead of refusing (DECISIONS.md #1165, from lowcodejs
 * `grantsBeyondActor`):
 *
 * - **grant ceiling**: nobody creates, edits, archives or hands out a group with a permission it
 *   does not hold itself, and nobody takes such a group from an account;
 * - **self-lock**: nobody takes `GROUPS_MANAGE` or `USERS_MANAGE` from its own account, by editing
 *   or archiving a group it is in, or by changing its own groups.
 *
 * The platform owner holds the whole catalog whatever its groups (`auth()` hands it full), so
 * nothing is above it and nothing locks it: the only bypass, the same as the server's guard.
 *
 * One rule has no bypass (DECISIONS.md #1168): the **sign-up group**, the one whoever signs up
 * through the public route is born in, never receives `GROUPS_MANAGE` or `USERS_MANAGE` through
 * the routes, or every public sign-up would manage groups or accounts. The project's seed
 * (`permission-groups.project.ts`) stays the deliberate door.
 */
export class PermissionGroup {
  private constructor(private readonly props: PermissionGroupProps) {}

  /** Birth, by who manages groups: live, never the seed's. The id and the clock come from outside. */
  static create(input: {
    readonly id: string
    readonly slug: string
    readonly name: string
    readonly description?: string | null
    readonly permissions: ReadonlyArray<Permission>
    readonly now: Date
  }): PermissionGroup {
    return new PermissionGroup({
      id: input.id,
      slug: input.slug,
      name: input.name,
      description: input.description ?? null,
      system: false,
      permissions: PermissionGroup.unique(input.permissions),
      createdAt: input.now,
      updatedAt: input.now,
      deletedAt: null,
    })
  }

  /** Rehydration by the repository: the data passed through the rules when it was saved. */
  static restore(props: PermissionGroupProps): PermissionGroup {
    return new PermissionGroup({
      ...props,
      permissions: PermissionGroup.unique(props.permissions),
    })
  }

  /**
   * The manager as the rules read it inside a unit of work (DECISIONS.md #1169): its capability is
   * what its live groups grant now, read under the lock, and not what `auth()` read before the lock
   * was taken. Two changes of the same account at once are then judged one after the other, each
   * over what the other left. The platform owner keeps the whole catalog, which is not its groups'.
   */
  static capability(
    manager: GroupManager,
    held: ReadonlyArray<PermissionGroup>,
  ): GroupManager {
    if (manager.platformRole === PLATFORM_ROLE.OWNER) return manager

    return {
      id: manager.id,
      platformRole: manager.platformRole,
      permissions: PermissionGroup.unique(
        held.flatMap((group) => group.grants()),
      ),
    }
  }

  /**
   * Whether `manager` may create the group of `draft`: never the sign-up slug with a management
   * permission, and only permissions the manager holds. `signUpSlug` is the project's
   * `SIGN_UP_GROUP` (`SignUpGroupConfig`), `null` for a sign-up with no group.
   */
  static bornBy(
    manager: GroupManager,
    draft: PermissionGroupDraft,
    signUpSlug: string | null,
  ): Either<PermissionGroupSignUp | PermissionGroupCeiling, null> {
    const unsafe = PermissionGroup.signUpManagement(
      draft.slug,
      draft.permissions,
      signUpSlug,
    )
    if (unsafe.length > 0)
      return left({ code: 'PERMISSION_GROUP_SIGN_UP', permissions: unsafe })

    return PermissionGroup.creatableBy(manager, draft.permissions)
  }

  /**
   * The grant ceiling at the birth: the manager holds every permission the new group would grant.
   */
  static creatableBy(
    manager: GroupManager,
    permissions: ReadonlyArray<Permission>,
  ): Either<PermissionGroupCeiling, null> {
    const beyond = PermissionGroup.beyond(manager, permissions)
    if (beyond.length > 0)
      return left({ code: 'PERMISSION_GROUP_CEILING', permissions: beyond })

    return right(null)
  }

  /**
   * The grant ceiling over what the group grants now: the manager holds every permission of it.
   * Asked before any write on the group and before handing it to, or taking it from, an account.
   */
  grantableBy(
    manager: GroupManager,
  ): Either<PermissionGroupCeiling, PermissionGroup> {
    const beyond = PermissionGroup.beyond(manager, this.props.permissions)
    if (beyond.length > 0)
      return left({ code: 'PERMISSION_GROUP_CEILING', permissions: beyond })

    return right(this)
  }

  /**
   * Whether `manager` may apply `edit`: the group as it is and the permissions it would grant are
   * both within the ceiling, and, when the manager is in the group, its own account keeps the
   * management. `held` are the manager's live groups, this one among them when it is a member.
   * Before all that, the sign-up group (`signUpSlug`) receives no management permission.
   */
  editableBy(
    manager: GroupManager,
    edit: PermissionGroupEdit,
    held: ReadonlyArray<PermissionGroup>,
    signUpSlug: string | null,
  ): Either<
    PermissionGroupSignUp | PermissionGroupCeiling | PermissionGroupSelfLock,
    PermissionGroup
  > {
    // Only what the edit adds: a management permission the project's seed gave the sign-up group
    // stays, and the group can still be renamed.
    const granted = new Set<Permission>(this.props.permissions)
    const unsafe = PermissionGroup.signUpManagement(
      this.props.slug,
      edit.permissions.filter((permission) => !granted.has(permission)),
      signUpSlug,
    )
    if (unsafe.length > 0)
      return left({ code: 'PERMISSION_GROUP_SIGN_UP', permissions: unsafe })

    const reachable = this.grantableBy(manager)
    if (reachable.isLeft()) return left(reachable.value)

    const beyond = PermissionGroup.beyond(manager, edit.permissions)
    if (beyond.length > 0)
      return left({ code: 'PERMISSION_GROUP_CEILING', permissions: beyond })

    if (!held.some((group) => group.id === this.id)) return right(this)

    const lost = PermissionGroup.lost(manager, [
      ...this.others(held).flatMap((group) => group.grants()),
      ...edit.permissions,
    ])
    if (lost.length > 0)
      return left({ code: 'PERMISSION_GROUP_SELF_LOCK', permissions: lost })

    return right(this)
  }

  /** The edit of the groups form. The slug stays: it is the handle the seed and the project read. */
  edit(edit: PermissionGroupEdit, now: Date): void {
    this.props.name = edit.name
    this.props.description = edit.description
    this.props.permissions = PermissionGroup.unique(edit.permissions)
    this.props.updatedAt = now
  }

  /**
   * Whether `manager` may send the group to the trash: never a system group, never one above the
   * manager, and never the group that gives the manager's own account its management. One answer
   * for the policy of the single `archive` and for the bulk one, which skips what this refuses.
   */
  archivableBy(
    manager: GroupManager,
    held: ReadonlyArray<PermissionGroup>,
  ): Either<PermissionGroupRefusal, PermissionGroup> {
    if (this.props.system) return left({ code: 'PERMISSION_GROUP_SYSTEM' })

    const reachable = this.grantableBy(manager)
    if (reachable.isLeft()) return left(reachable.value)

    if (!held.some((group) => group.id === this.id)) return right(this)

    const lost = PermissionGroup.lost(
      manager,
      this.others(held).flatMap((group) => group.grants()),
    )
    if (lost.length > 0)
      return left({ code: 'PERMISSION_GROUP_SELF_LOCK', permissions: lost })

    return right(this)
  }

  /**
   * Whether `manager` may change the groups of an account from `current` to `next`. Every group
   * that enters or leaves is within the manager's ceiling (a group that stays is not asked), and on
   * its own account the manager keeps the management the next groups would give it.
   */
  static assignableBy(
    manager: GroupManager,
    change: GroupAssignment,
  ): Either<PermissionGroupCeiling | PermissionGroupSelfLock, null> {
    const before = new Set(change.current.map((group) => group.id))
    const after = new Set(change.next.map((group) => group.id))
    const moved = [
      ...change.next.filter((group) => !before.has(group.id)),
      ...change.current.filter((group) => !after.has(group.id)),
    ]
    const beyond = PermissionGroup.beyond(
      manager,
      moved.flatMap((group) => group.props.permissions),
    )
    if (beyond.length > 0)
      return left({ code: 'PERMISSION_GROUP_CEILING', permissions: beyond })

    if (manager.id !== change.userId) return right(null)

    const lost = PermissionGroup.lost(
      manager,
      change.next.flatMap((group) => group.grants()),
    )
    if (lost.length > 0)
      return left({ code: 'PERMISSION_GROUP_SELF_LOCK', permissions: lost })

    return right(null)
  }

  /** What the group grants to its members now: nothing while it is in the trash. */
  grants(): ReadonlyArray<Permission> {
    if (this.archived) return []

    return this.props.permissions
  }

  get archived(): boolean {
    return this.trash().archived
  }

  /** Into the trash. A system group refuses here too, whoever calls (DECISIONS.md #1070). */
  archive(
    at: Date,
  ): Either<
    PermissionGroupSystem | PermissionGroupAlreadyArchived,
    PermissionGroup
  > {
    if (this.props.system) return left({ code: 'PERMISSION_GROUP_SYSTEM' })

    const moved = this.trash().archive(at)
    if (moved.isLeft())
      return left({ code: 'PERMISSION_GROUP_ALREADY_ARCHIVED' })
    this.props.deletedAt = moved.value.deletedAt

    return right(this)
  }

  unarchive(): Either<PermissionGroupNotArchived, PermissionGroup> {
    const moved = this.trash().unarchive()
    if (moved.isLeft()) return left({ code: 'PERMISSION_GROUP_NOT_ARCHIVED' })
    this.props.deletedAt = moved.value.deletedAt

    return right(this)
  }

  deletable(): Either<PermissionGroupNotArchived, PermissionGroup> {
    if (this.trash().deletable().isLeft())
      return left({ code: 'PERMISSION_GROUP_NOT_ARCHIVED' })

    return right(this)
  }

  get id(): string {
    return this.props.id
  }

  snapshot(): Readonly<PermissionGroupProps> {
    return { ...this.props, permissions: [...this.props.permissions] }
  }

  private trash(): Trash {
    return Trash.restore(this.props.deletedAt)
  }

  /** The manager's groups but this one. */
  private others(
    held: ReadonlyArray<PermissionGroup>,
  ): ReadonlyArray<PermissionGroup> {
    return held.filter((group) => group.id !== this.id)
  }

  /**
   * The management permissions among `permissions` when `slug` is the sign-up group's: what the
   * routes never give it. Empty for any other group and for a project with no sign-up group.
   */
  private static signUpManagement(
    slug: string,
    permissions: ReadonlyArray<Permission>,
    signUpSlug: string | null,
  ): Permission[] {
    if (signUpSlug === null || slug !== signUpSlug) return []

    return PermissionGroup.unique(permissions).filter((permission) =>
      MANAGEMENT.includes(permission),
    )
  }

  /** Each permission once, sorted: the order the database and the response give. */
  private static unique(permissions: ReadonlyArray<Permission>): Permission[] {
    return [...new Set(permissions)].toSorted()
  }

  /** The permissions among `permissions` the manager does not hold, each once, sorted. */
  private static beyond(
    manager: GroupManager,
    permissions: ReadonlyArray<Permission>,
  ): Permission[] {
    const held = new Set<Permission>(manager.permissions ?? [])

    return PermissionGroup.unique(permissions).filter(
      (permission) => !held.has(permission),
    )
  }

  /**
   * The management permissions the manager holds now and would no longer hold with `after`, the
   * permissions its groups would grant. Empty for the platform owner, whose catalog is not its
   * groups'.
   */
  private static lost(
    manager: GroupManager,
    after: ReadonlyArray<Permission>,
  ): Permission[] {
    if (manager.platformRole === PLATFORM_ROLE.OWNER) return []

    const held = new Set<Permission>(manager.permissions ?? [])
    const kept = new Set<Permission>(after)

    return MANAGEMENT.filter(
      (permission) => held.has(permission) && !kept.has(permission),
    )
  }

  /**
   * What the seed grants to a system group that already exists (from lowcodejs `grantedByDefault`):
   * the defaults it never granted before, each once, in the code's order. A default already granted
   * once is not granted again, so a permission the administrator revoked stays revoked; a default the
   * code dropped is not taken away.
   */
  static defaultsToGrant(
    defaults: ReadonlyArray<Permission>,
    grantedByDefault: ReadonlyArray<Permission>,
  ): Permission[] {
    const granted = new Set<Permission>(grantedByDefault)

    return [...new Set(defaults)].filter(
      (permission) => !granted.has(permission),
    )
  }

  /**
   * The slug of the group whoever signs up through the public route is born in, `null` for a sign-up
   * with no group (DECISIONS.md #1070). It is one of the project's groups, so it exists with a fixed
   * slug when the route serves, and never one that holds the whole catalog: the public route would
   * create administrators. Anything else is a configuration to fix, not a request to refuse, so it
   * throws: the seed stops the deploy on it and the repository joins nobody.
   */
  static signUpSlug(
    groups: ReadonlyArray<SignUpCandidate>,
    signUpGroup: string | null,
  ): string | null {
    if (signUpGroup === null) return null

    const group = groups.find((item) => item.slug === signUpGroup)
    if (group === undefined)
      throw new Error(
        `SIGN_UP_GROUP "${signUpGroup}" is not a group of permission-groups.project.ts: name one of its groups, or null for a sign-up with no group`,
      )
    if (group.permissions === 'all')
      throw new Error(
        `SIGN_UP_GROUP "${signUpGroup}" holds the whole catalog: the public sign-up would create administrators; name a group with a list of permissions`,
      )

    return group.slug
  }
}
