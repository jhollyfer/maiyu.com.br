import type {
  ADMINISTRATION_USER_SORT_COLUMNS,
  ActiveStatus,
  Either,
  Paginated,
  PlatformRole,
  TrashedMode,
} from '@maiyu/shared'

import type { PageCriteria } from '#core/page-criteria'
import { SessionFields } from '#core/session-fields'
import type { User, UserProps } from '#domain/user/user.entity'
import type { UserError } from '#domain/user/user.errors'

/** The staff's listing of accounts (DECISIONS.md #953): the search reads name, e-mail and phone. */
export type UserListCriteria = PageCriteria<
  (typeof ADMINISTRATION_USER_SORT_COLUMNS)[number]
> & {
  readonly trashed?: TrashedMode
  readonly platformRole?: PlatformRole
  readonly status?: ActiveStatus
}

/**
 * The account picker (DECISIONS.md #954): the live, active members of one tenant, by name. There is
 * no "every account" mode: `tenantId: null` (a session with no tenant) reads no row (fail-closed,
 * `_standards/backend.md` §4.6).
 */
export type UserLookupCriteria = Omit<PageCriteria<'name'>, 'sort'> & {
  readonly tenantId: string | null
}

/** An item of the picker: the id and the name, nothing the staff's listing guards. */
export type UserLookupItem = { readonly id: string; readonly name: string }

/**
 * Extension point (KIT.md §3.4): the account persistence, by intent
 * (`_standards/domain.md` §5.1). The project adds its reads and writes; the kit session
 * use cases only call `findById`, `findByEmail`, `findByPhone` and `rehashPassword`, and their unit specs
 * `delete`.
 *
 * The password enters in plain text on `save` and comes back hashed on reads: hashing is
 * persistence mechanics, not an account rule. `save` revokes every session of the account when the
 * password, the platform role, the e-mail, the phone or the status changed, in the same transaction:
 * an old cookie stops at the next request instead of outliving the change.
 */
export abstract class UserRepository {
  /** Whether the write from `stored` to `next` ends the account's sessions. */
  protected endsSessions(
    stored: Readonly<UserProps>,
    next: Readonly<UserProps>,
  ): boolean {
    // Going to the trash ends them too; the instants compare by value, never by reference.
    const trash = stored.deletedAt?.getTime() !== next.deletedAt?.getTime()

    return trash || SessionFields.changed(stored, next).length > 0
  }

  /** The live account; a deleted one reads as absent. */
  abstract findById(id: string): Promise<User | null>
  /** Locks the live account until the caller's credential transaction ends. */
  abstract findForCredentialChange(id: string): Promise<User | null>
  /**
   * The e-mail `unique` holds for the whole table. Live by default; `trashed` reaches the trash, as
   * the staff's `create` does to bring an archived account back (`User.revive`).
   */
  abstract findByEmail(
    email: string,
    trashed?: TrashedMode,
  ): Promise<User | null>
  /**
   * The account the staff writes on, on the side of the trash `trashed` names (`TrashStore`,
   * `_standards/backend.md` §4.8). Accounts belong to no tenant: who may write is the route group
   * (`platform({ roles })`) and `UserPolicy`, not a scope in the query.
   */
  abstract findWritable(id: string, trashed: TrashedMode): Promise<User | null>
  /** The live accounts among `ids`, in no promised order; an id that matches none is left out. */
  abstract findManyWritable(ids: ReadonlyArray<string>): Promise<User[]>
  abstract paginate(criteria: UserListCriteria): Promise<Paginated<User>>
  abstract lookup(
    criteria: UserLookupCriteria,
  ): Promise<Paginated<UserLookupItem>>
  /**
   * The phone, in E.164, is `unique` for the whole table (DECISIONS.md #396). Live by default, as
   * the sign-in reads it; `trashed` reaches the trash, as the staff's `create` does for the account
   * that signs in by phone only.
   */
  abstract findByPhone(
    phone: string,
    trashed?: TrashedMode,
  ): Promise<User | null>
  /**
   * Writes the account or returns a conflict when its contact belongs to another account.
   */
  abstract save(user: User): Promise<Either<UserError, void>>
  /** Stores the account after its e-mail token has been proved in the caller's transaction. */
  saveVerifiedEmail(user: User): Promise<Either<UserError, void>> {
    return this.save(user)
  }

  /** Deletes for good; `false` when no row went (it left between the lookup and the delete). */
  abstract delete(user: User): Promise<boolean>
  /**
   * Redoes the hash only while the row still holds `stored` (`backend.md` §5.6 item 6):
   * `false` when the password changed in the meantime. A database failure is not
   * returned: it rises to the use-case's `catch` (`DECISIONS.md` #352).
   */
  abstract rehashPassword(
    id: string,
    stored: string,
    password: string,
  ): Promise<boolean>
}
