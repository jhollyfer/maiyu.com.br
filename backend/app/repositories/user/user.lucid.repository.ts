import { inject } from '@adonisjs/core'
import hash from '@adonisjs/core/services/hash'
import { DateTime } from 'luxon'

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

import { TransactionContext } from '#core/transaction-context'
import { User } from '#domain/user/user.entity'
import type { UserError } from '#domain/user/user.errors'
import TenantMembership from '#models/tenant-membership'
import UserModel from '#models/user'
import { SessionRepository } from '#repositories/session/session.repository'
import LucidMapping, { UNIQUE_TARGET } from '#repositories/shared/lucid-mapping'

const USER_EMAIL_INDEX = 'users_email_lower_key'

/** Extension point (KIT.md §3.4): the account on Lucid; the project adds its columns. */
@inject()
export class UserLucidRepository extends UserRepository {
  constructor(
    private readonly transaction: TransactionContext,
    private readonly sessions: SessionRepository,
  ) {
    super()
  }

  async findById(id: string): Promise<User | null> {
    const row = await UserModel.query({ client: this.transaction.client() })
      .where('id', id)
      .withScopes((scopes) => scopes.notDeleted())
      .first()
    if (!row) return null

    return this.toEntity(row)
  }

  async findForCredentialChange(id: string): Promise<User | null> {
    const trx = this.transaction.open()
    if (!trx) throw new Error('Credential changes require a transaction')

    const query = UserModel.query({ client: trx })
      .where('id', id)
      .withScopes((scopes) => scopes.notDeleted())
    // Serialize credential writers without conflicting with foreign-key checks on the user.
    query.knexQuery.forNoKeyUpdate()
    const row = await query.first()
    if (!row) return null

    return this.toEntity(row)
  }

  /**
   * By `lower(email)` on both sides (DECISIONS.md #408, #415): the unique index is over that
   * expression, so this is the comparison that uses it, and an account stored with a capital
   * (a path that skipped `Rule.email()`) is still found by the lowercase login.
   */
  async findByEmail(
    email: string,
    trashed?: TrashedMode,
  ): Promise<User | null> {
    const row = await this.byEmail(email)
      .withScopes((scopes) => scopes.trashed(trashed))
      .first()
    if (!row) return null

    return this.toEntity(row)
  }

  async findWritable(id: string, trashed: TrashedMode): Promise<User | null> {
    const row = await UserModel.query({ client: this.transaction.client() })
      .where('id', id)
      .withScopes((scopes) => scopes.trashed(trashed))
      .first()
    if (!row) return null

    return this.toEntity(row)
  }

  async findManyWritable(ids: ReadonlyArray<string>): Promise<User[]> {
    if (ids.length === 0) return []

    const rows = await UserModel.query({ client: this.transaction.client() })
      .whereIn('id', [...ids])
      .withScopes((scopes) => scopes.notDeleted())

    return rows.map((row) => this.toEntity(row))
  }

  async paginate(criteria: UserListCriteria): Promise<Paginated<User>> {
    const query = UserModel.query({
      client: this.transaction.client(),
    }).withScopes((scopes) => scopes.trashed(criteria.trashed))

    if (criteria.platformRole)
      query.where('platformRole', criteria.platformRole)
    if (criteria.status) query.where('status', criteria.status)

    // The `OR` goes inside a subquery: chained directly it would escape the filters above.
    if (criteria.search) {
      const search = LucidMapping.contains(criteria.search)

      query.where((builder) => {
        builder
          .whereILike('name', search)
          .orWhereILike('email', search)
          .orWhereILike('phone', search)
      })
    }

    return LucidMapping.page(query, criteria, (row) => this.toEntity(row))
  }

  /**
   * The members of the tenant, live and active, by name (DECISIONS.md #954). The membership is a
   * subquery, not a join: an account with two memberships in the tenant cannot exist (`unique`), but
   * a join would still carry the membership's columns into the select.
   */
  async lookup(
    criteria: UserLookupCriteria,
  ): Promise<Paginated<UserLookupItem>> {
    const client = this.transaction.client()
    const query = UserModel.query({ client })
      .withScopes((scopes) => scopes.notDeleted())
      .where('status', ACTIVE_STATUS.ACTIVE)

    if (criteria.tenantId === null) query.whereRaw('1 = 0')
    else
      query.whereIn(
        'id',
        client
          .from(TenantMembership.table)
          .select('user_id')
          .where('tenant_id', criteria.tenantId),
      )

    if (criteria.search)
      query.whereILike('name', LucidMapping.contains(criteria.search))

    return LucidMapping.page(query, { ...criteria, sort: 'name' }, (row) => ({
      id: row.id,
      name: row.name,
    }))
  }

  async findByPhone(
    phone: string,
    trashed?: TrashedMode,
  ): Promise<User | null> {
    const row = await UserModel.query({ client: this.transaction.client() })
      .where('phone', phone)
      .withScopes((scopes) => scopes.trashed(trashed))
      .first()
    if (!row) return null

    return this.toEntity(row)
  }

  /**
   * Find, then insert or update (`_standards/domain.md` §5.2, never `updateOrCreate`): the stored
   * row is what says whether the change ends the account's sessions. The model hook hashes only a
   * dirty password: the stored hash written back unchanged is not dirty, so it is not hashed twice.
   *
   * A phone that belongs to another account is `USER_PHONE_TAKEN`, checked under a lock per number
   * so two accounts changing to the same one do not both pass (`LucidMapping.findUnderUniqueLock`)
   * and the unique index never has to refuse it, which would write the number in the log.
   */
  async save(user: User): Promise<Either<UserError, void>> {
    return this.transaction.atomic(async () => {
      const client = this.transaction.client()
      const next = user.snapshot()
      const { id, createdAt, updatedAt, deletedAt, ...columns } = next
      const existing = await UserModel.find(id, { client })

      if (next.email !== null && next.email !== existing?.email) {
        const owner = await this.emailOwner(next.email)
        if (owner !== null && owner.id !== id)
          return left({ code: 'USER_EMAIL_TAKEN' })
      }

      if (next.phone !== null && next.phone !== existing?.phone) {
        const owner = await this.phoneOwner(next.phone)
        if (owner !== null && owner.id !== id)
          return left({ code: 'USER_PHONE_TAKEN' })
      }

      if (!existing) {
        await UserModel.create(
          {
            id,
            ...columns,
            createdAt: DateTime.fromJSDate(createdAt),
            updatedAt: LucidMapping.dateTime(updatedAt),
            deletedAt: LucidMapping.dateTime(deletedAt),
          },
          { client },
        )
        return right(undefined)
      }

      const ends = this.endsSessions(this.toEntity(existing).snapshot(), next)
      const written = await LucidMapping.unlessUnique(
        existing
          .merge({
            ...columns,
            updatedAt: LucidMapping.dateTime(updatedAt),
            deletedAt: LucidMapping.dateTime(deletedAt),
          })
          .save(),
        USER_EMAIL_INDEX,
      )
      if (written.isLeft()) return left({ code: 'USER_EMAIL_TAKEN' })
      if (ends) await this.sessions.revokeAll(id)

      return right(undefined)
    })
  }

  private byEmail(email: string) {
    return UserModel.query({ client: this.transaction.client() }).whereRaw(
      'lower(email) = lower(?)',
      [email],
    )
  }

  private emailOwner(email: string): Promise<UserModel | null> {
    const trx = this.transaction.open()
    if (!trx)
      throw new Error('Checking e-mail uniqueness requires a transaction')

    return LucidMapping.findUnderUniqueLock(
      trx,
      UNIQUE_TARGET.USER_EMAIL,
      email.toLowerCase(),
      () => this.byEmail(email).first(),
    )
  }

  /**
   * The account that holds `phone`, read under the number's lock; needs the transaction `save`
   * opened. The trash is included: `users.phone` is `unique` for the whole table, so an archived
   * account still holds its number, and missing it would let the index refuse the write as a `500`
   * that writes the number in the log.
   */
  private async phoneOwner(phone: string): Promise<UserModel | null> {
    const trx = this.transaction.open()
    if (!trx)
      throw new Error('Checking phone uniqueness requires a transaction')

    return LucidMapping.findUnderUniqueLock(
      trx,
      UNIQUE_TARGET.USER_PHONE,
      phone,
      () => UserModel.query({ client: trx }).where('phone', phone).first(),
    )
  }

  async delete(user: User): Promise<boolean> {
    const deleted: ReadonlyArray<unknown> = await UserModel.query({
      client: this.transaction.client(),
    })
      .where('id', user.id)
      .delete()
      .returning('id')

    return deleted.length > 0
  }

  async rehashPassword(
    id: string,
    stored: string,
    password: string,
  ): Promise<boolean> {
    // Conditional write that skips the model hook: it hashes here, with the default
    // driver, and only while the row still holds the hash that was verified.
    const changed = await UserModel.query({
      client: this.transaction.client(),
    })
      .where('id', id)
      .where('password', stored)
      .update({ password: await hash.make(password) }, ['id'])

    return changed.length > 0
  }

  private toEntity(row: UserModel): User {
    return User.restore({
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      password: row.password,
      platformRole: row.platformRole,
      status: row.status,
      avatarId: row.avatarId,
      createdAt: row.createdAt.toJSDate(),
      updatedAt: LucidMapping.date(row.updatedAt),
      deletedAt: LucidMapping.date(row.deletedAt),
    })
  }
}
