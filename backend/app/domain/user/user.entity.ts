import {
  ACTIVE_STATUS,
  PLATFORM_ROLE_RANK,
  left,
  right,
  type ActiveStatus,
  type Either,
  type PlatformRole,
} from '@maiyu/shared'

import type {
  UserAdministrationRefusal,
  UserAlreadyArchived,
  UserError,
  UserNotArchived,
} from './user.errors.ts'

import { Trash } from '#domain/shared/trash.value-object'

export type UserProps = {
  readonly id: string
  name: string
  /** Lowercase; `null` for the account that signs in by phone (DECISIONS.md #396). */
  email: string | null
  /** E.164 (`+5597991234567`); `null` for the account that signs in by e-mail. */
  phone: string | null
  /**
   * The hash, once saved. Plain text only between `create` and the repository's `save`:
   * hashing is persistence (model hook), not an account rule.
   */
  password: string
  platformRole: PlatformRole
  status: ActiveStatus
  /** The profile photo: a file of `storages`; `null` is no photo. */
  avatarId: string | null
  readonly createdAt: Date
  updatedAt: Date | null
  /** The instant the account went to the trash (`Trash`); `null` is a live account. */
  deletedAt: Date | null
}

/** Who acts on an account: what the rank and the self rules read (`Actor` fits). */
export type UserManager = {
  readonly id: string
  readonly platformRole: PlatformRole
}

/** What the platform's staff may change on an account (DECISIONS.md #953): never the password. */
export type UserAdministration = {
  readonly name?: string
  readonly email?: string
  readonly phone?: string
  readonly platformRole?: PlatformRole
  readonly status?: ActiveStatus
}

/** What the staff types when an archived account comes back through `create` (`revive`). */
export type UserRevival = {
  readonly name: string
  readonly phone?: string | null
  readonly password: string
  readonly platformRole: PlatformRole
}

/**
 * Extension point (KIT.md §3.4): the project grows the account here. The kit session use
 * cases only rely on `id`, `snapshot().password` and `canSignIn()`.
 */
export class User {
  private constructor(private readonly props: UserProps) {}

  /** Birth. The id and the clock come from outside: the domain does no I/O. */
  static create(input: {
    readonly id: string
    readonly name: string
    readonly email?: string | null
    readonly phone?: string | null
    readonly password: string
    readonly platformRole: PlatformRole
    readonly status?: ActiveStatus
    readonly avatarId?: string | null
    readonly now: Date
  }): Either<UserError, User> {
    if (input.name.trim() === '') return left({ code: 'USER_NAME_EMPTY' })

    const email = input.email ?? null
    const phone = input.phone ?? null
    if (email === null && phone === null)
      return left({ code: 'USER_CONTACT_REQUIRED' })

    return right(
      new User({
        id: input.id,
        name: input.name,
        email,
        phone,
        password: input.password,
        platformRole: input.platformRole,
        status: input.status ?? ACTIVE_STATUS.ACTIVE,
        avatarId: input.avatarId ?? null,
        createdAt: input.now,
        updatedAt: input.now,
        deletedAt: null,
      }),
    )
  }

  /** Rehydration by the repository: the data passed through the rules when it was saved. */
  static restore(props: UserProps): User {
    return new User({ ...props })
  }

  /** An inactive account gets the same refusal as someone who gets the password wrong. */
  canSignIn(): boolean {
    return this.props.status === ACTIVE_STATUS.ACTIVE
  }

  /**
   * The owner's own edit: the name, the password, the phone, the e-mail, the photo or any of them.
   * A new password enters in plain text, as in `create`; the repository hashes it on `save`. The
   * password, the phone and the e-mail are what the account signs in with, so changing any of them
   * ends its sessions. The e-mail arrives here only after its confirmation token was proved.
   */
  update(
    patch: {
      readonly name?: string
      readonly password?: string
      readonly phone?: string
      readonly email?: string
      readonly avatarId?: string | null
    },
    now: Date,
  ): void {
    if (patch.name !== undefined) this.props.name = patch.name
    if (patch.password !== undefined) this.props.password = patch.password
    if (patch.phone !== undefined) this.props.phone = patch.phone
    if (patch.email !== undefined) this.props.email = patch.email
    if (patch.avatarId !== undefined) this.props.avatarId = patch.avatarId
    this.props.updatedAt = now
  }

  /**
   * Whether `role` sits below `manager` in `PLATFORM_ROLE_RANK` (DECISIONS.md #953): what an account
   * may grant, and the role of the accounts it may manage. The owner is above everyone, so no role
   * grants it and no account reaches it through the API.
   */
  static outranks(manager: PlatformRole, role: PlatformRole): boolean {
    return PLATFORM_ROLE_RANK[manager] > PLATFORM_ROLE_RANK[role]
  }

  isSelf(manager: UserManager): boolean {
    return manager.id === this.props.id
  }

  /**
   * Whether `manager` acts on this account: its own (only what is not access, see
   * `changesOwnAccess`) or one whose role it outranks. One rule for the single actions (through
   * `UserPolicy`) and for the bulk ones, which skip the accounts it refuses.
   */
  manageableBy(manager: UserManager): boolean {
    if (this.isSelf(manager)) return true

    return User.outranks(manager.platformRole, this.props.platformRole)
  }

  /**
   * Whether the change touches the access of the manager's own account: its role or its status.
   * Refused, so the last administrator does not lock itself out by accident.
   */
  changesOwnAccess(manager: UserManager, patch: UserAdministration): boolean {
    if (!this.isSelf(manager)) return false

    const role =
      patch.platformRole !== undefined &&
      patch.platformRole !== this.props.platformRole
    const status =
      patch.status !== undefined && patch.status !== this.props.status

    return role || status
  }

  /**
   * Whether `manager` may apply `patch` to this account (DECISIONS.md #953): an account it
   * outranks or its own, never the access of its own, and a role only below its own. One answer
   * for `UserPolicy.update` and for the use case that asks again over the locked row.
   */
  administrableBy(
    manager: UserManager,
    patch: UserAdministration,
  ): Either<UserAdministrationRefusal, User> {
    if (!this.manageableBy(manager)) return left({ code: 'USER_PRIVILEGED' })
    if (this.changesOwnAccess(manager, patch))
      return left({ code: 'USER_SELF' })
    const role = patch.platformRole
    if (
      role !== undefined &&
      !this.isSelf(manager) &&
      !User.outranks(manager.platformRole, role)
    )
      return left({ code: 'USER_ROLE_FORBIDDEN' })

    return right(this)
  }

  /**
   * The staff's edit of an account (DECISIONS.md #953): the name, the contact, the role and the
   * status, never the password. The repository ends the account's sessions on the same write when
   * the e-mail, the phone, the role or the status changed.
   */
  administer(patch: UserAdministration, now: Date): void {
    if (patch.name !== undefined) this.props.name = patch.name
    if (patch.email !== undefined) this.props.email = patch.email
    if (patch.phone !== undefined) this.props.phone = patch.phone
    if (patch.platformRole !== undefined)
      this.props.platformRole = patch.platformRole
    if (patch.status !== undefined) this.props.status = patch.status
    this.props.updatedAt = now
  }

  get archived(): boolean {
    return this.trash().archived
  }

  archive(at: Date): Either<UserAlreadyArchived, User> {
    const moved = this.trash().archive(at)
    if (moved.isLeft()) return left({ code: 'USER_ALREADY_ARCHIVED' })
    this.props.deletedAt = moved.value.deletedAt

    return right(this)
  }

  unarchive(): Either<UserNotArchived, User> {
    const moved = this.trash().unarchive()
    if (moved.isLeft()) return left({ code: 'USER_NOT_ARCHIVED' })
    this.props.deletedAt = moved.value.deletedAt

    return right(this)
  }

  deletable(): Either<UserNotArchived, User> {
    if (this.trash().deletable().isLeft())
      return left({ code: 'USER_NOT_ARCHIVED' })

    return right(this)
  }

  /**
   * The archived account whose e-mail a new registration types comes back (`_standards/backend.md`
   * §4.8, revive-on-create): the same row, `id` and `createdAt`, with what was typed now, live and
   * active. The e-mail is `unique` for the whole table, so inserting again would hit the index. A
   * live account is refused: that e-mail belongs to someone the staff sees.
   *
   * The password is new, so the repository ends every session the account had before the trash,
   * in the same write.
   */
  revive(input: UserRevival, now: Date): Either<UserNotArchived, User> {
    if (!this.archived) return left({ code: 'USER_NOT_ARCHIVED' })

    this.props.name = input.name
    if (input.phone !== undefined) this.props.phone = input.phone
    this.props.password = input.password
    this.props.platformRole = input.platformRole
    this.props.status = ACTIVE_STATUS.ACTIVE
    this.props.deletedAt = null
    this.props.updatedAt = now

    return right(this)
  }

  private trash(): Trash {
    return Trash.restore(this.props.deletedAt)
  }

  get id(): string {
    return this.props.id
  }

  snapshot(): Readonly<UserProps> {
    return { ...this.props }
  }
}
