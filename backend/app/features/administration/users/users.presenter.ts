import type { AdministrationUserResponse } from '@maiyu/shared'

import type { User } from '#domain/user/user.entity'

/**
 * The account in the shape of the `shared/` response (`_standards/architecture.md` §10): an
 * allowlist, one field at a time. The password and its hash are on the entity and never leave,
 * because they are not in this list; a column the project adds to the account does not leave
 * either until it is written here.
 */
export class AdministrationUserPresenter {
  static show(user: User): AdministrationUserResponse {
    const props = user.snapshot()

    return {
      id: props.id,
      name: props.name,
      email: props.email,
      phone: props.phone,
      platformRole: props.platformRole,
      status: props.status,
      createdAt: props.createdAt.toISOString(),
      updatedAt: props.updatedAt?.toISOString() ?? null,
      deletedAt: props.deletedAt?.toISOString() ?? null,
    }
  }
}
