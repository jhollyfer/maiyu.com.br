import { inject } from '@adonisjs/core'
import hash from '@adonisjs/core/services/hash'

import {
  ACTIVE_STATUS,
  left,
  right,
  type Either,
  type Paginated,
  type TrashedMode,
} from '@maiyu/shared'

import {
  UserRepository,
  type UserListCriteria,
  type UserLookupCriteria,
  type UserLookupItem,
} from './user.repository.ts'

import MemoryRows from '#core/memory-rows'
import { User, type UserProps } from '#domain/user/user.entity'
import type { UserError } from '#domain/user/user.errors'
import { SessionRepository } from '#repositories/session/session.repository'

/**
 * Extension point (KIT.md §3.4): the second real implementation, for the use case unit
 * test (`_standards/domain.md` §5.3). It keeps copies, so the test does not change the
 * "database" by reference.
 *
 * It hashes the password on `save` when it changed, as the model hook does, and revokes the
 * account's sessions on the same changes as the Lucid one: without that the sign-in spec would
 * pass against a lying double.
 */
@inject()
export class UserMemoryRepository extends UserRepository {
  private readonly rows = new Map<string, UserProps>()
  /** The tenant memberships the picker reads (`lookup`): account id to the tenants it belongs to. */
  private readonly memberships = new Map<string, Set<string>>()

  constructor(private readonly sessions: SessionRepository) {
    super()
  }

  /** A membership for `lookup`: the Lucid one reads `tenant_memberships`, this one keeps it here. */
  addMembership(userId: string, tenantId: string): void {
    const tenants = this.memberships.get(userId) ?? new Set<string>()
    tenants.add(tenantId)
    this.memberships.set(userId, tenants)
  }

  async findById(id: string): Promise<User | null> {
    const props = this.rows.get(id)
    if (!props || props.deletedAt !== null) return null

    return User.restore(structuredClone(props))
  }

  findForCredentialChange(id: string): Promise<User | null> {
    return this.findById(id)
  }

  async findByEmail(
    email: string,
    trashed?: TrashedMode,
  ): Promise<User | null> {
    const props = [...this.rows.values()].find(
      (row) =>
        row.email?.toLowerCase() === email.toLowerCase() &&
        MemoryRows.inTrash(row, trashed),
    )
    if (!props) return null

    return User.restore(structuredClone(props))
  }

  async findByPhone(
    phone: string,
    trashed?: TrashedMode,
  ): Promise<User | null> {
    const props = [...this.rows.values()].find(
      (row) => row.phone === phone && MemoryRows.inTrash(row, trashed),
    )
    if (!props) return null

    return User.restore(structuredClone(props))
  }

  async findWritable(id: string, trashed: TrashedMode): Promise<User | null> {
    const props = this.rows.get(id)
    if (!props || !MemoryRows.inTrash(props, trashed)) return null

    return User.restore(structuredClone(props))
  }

  async findManyWritable(ids: ReadonlyArray<string>): Promise<User[]> {
    return ids
      .map((id) => this.rows.get(id))
      .filter(
        (props): props is UserProps =>
          props !== undefined && props.deletedAt === null,
      )
      .map((props) => User.restore(structuredClone(props)))
  }

  async paginate(criteria: UserListCriteria): Promise<Paginated<User>> {
    const rows = [...this.rows.values()]
      .filter((row) => MemoryRows.inTrash(row, criteria.trashed))
      .filter(
        (row) =>
          !criteria.platformRole || row.platformRole === criteria.platformRole,
      )
      .filter((row) => !criteria.status || row.status === criteria.status)
      .filter((row) =>
        MemoryRows.contains(
          [row.name, row.email ?? '', row.phone ?? ''],
          criteria.search,
        ),
      )

    return MemoryRows.page(rows, criteria, {
      sortValue: (row) => row[criteria.sort],
      toItem: (row) => User.restore(structuredClone(row)),
    })
  }

  async lookup(
    criteria: UserLookupCriteria,
  ): Promise<Paginated<UserLookupItem>> {
    const rows = [...this.rows.values()]
      .filter((row) => row.deletedAt === null)
      .filter((row) => row.status === ACTIVE_STATUS.ACTIVE)
      .filter(
        (row) =>
          criteria.tenantId !== null &&
          this.memberships.get(row.id)?.has(criteria.tenantId),
      )
      .filter((row) => MemoryRows.contains([row.name], criteria.search))

    return MemoryRows.page(
      rows,
      { ...criteria, sort: 'name' },
      {
        sortValue: (row) => row.name,
        toItem: (row) => ({ id: row.id, name: row.name }),
      },
    )
  }

  async save(user: User): Promise<Either<UserError, void>> {
    const snapshot = structuredClone(user.snapshot())
    if (snapshot.email !== null) {
      const owner = await this.findByEmail(snapshot.email)
      if (owner !== null && owner.id !== snapshot.id)
        return left({ code: 'USER_EMAIL_TAKEN' })
    }

    const taken = [...this.rows.values()].some(
      (row) =>
        snapshot.phone !== null &&
        row.phone === snapshot.phone &&
        row.id !== snapshot.id,
    )
    if (taken) return left({ code: 'USER_PHONE_TAKEN' })

    const stored = this.rows.get(snapshot.id)
    let password = snapshot.password
    if (!stored || stored.password !== snapshot.password)
      password = await hash.make(snapshot.password)

    this.rows.set(snapshot.id, { ...snapshot, password })
    if (stored && this.endsSessions(stored, snapshot))
      await this.sessions.revokeAll(snapshot.id)

    return right(undefined)
  }

  async delete(user: User): Promise<boolean> {
    return this.rows.delete(user.id)
  }

  async rehashPassword(
    id: string,
    stored: string,
    password: string,
  ): Promise<boolean> {
    const row = this.rows.get(id)
    if (!row || row.password !== stored) return false

    this.rows.set(id, { ...row, password: await hash.make(password) })

    return true
  }
}
