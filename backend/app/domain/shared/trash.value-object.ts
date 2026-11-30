import { left, right, type Either } from '@maiyu/shared'

/**
 * What the trash refuses, as a fact (`_standards/domain.md` §2). The entity that holds a `Trash`
 * renames it to its own code (`<RESOURCE>_ALREADY_ARCHIVED`, `<RESOURCE>_NOT_ARCHIVED`), and the
 * use case translates it to 409 (`_standards/backend.md` §4.8).
 */
export type TrashAlreadyArchived = { readonly code: 'TRASH_ALREADY_ARCHIVED' }
export type TrashNotArchived = { readonly code: 'TRASH_NOT_ARCHIVED' }
export type TrashFact = TrashAlreadyArchived | TrashNotArchived

/**
 * The trash state of a record, `deletedAt`, and its three transitions (`_standards/backend.md`
 * §4.8): `archive` writes the instant, `unarchive` clears it, and only an archived record is
 * `deletable`. Written once here instead of in every entity: the rule is the same for every
 * resource with a trash.
 *
 * Immutable, as every value object (`_standards/domain.md` §3): a transition returns a new `Trash`
 * and the entity keeps it in its props. The scopes that filter the trash live in the model
 * (`notDeleted`, `onlyDeleted`, `trashed(mode)`), never here.
 */
export class Trash {
  private constructor(readonly deletedAt: Date | null) {}

  /** A record that was just born: out of the trash. */
  static live(): Trash {
    return new Trash(null)
  }

  /** Rehydration by the repository, from the `deleted_at` column. */
  static restore(deletedAt: Date | null): Trash {
    return new Trash(deletedAt)
  }

  get archived(): boolean {
    return this.deletedAt !== null
  }

  /** Into the trash at `at`; an archived record keeps its first instant and is refused. */
  archive(at: Date): Either<TrashAlreadyArchived, Trash> {
    if (this.archived) return left({ code: 'TRASH_ALREADY_ARCHIVED' })

    return right(new Trash(at))
  }

  /** Out of the trash; a live record is refused, so a double click does not answer 200 twice. */
  unarchive(): Either<TrashNotArchived, Trash> {
    if (!this.archived) return left({ code: 'TRASH_NOT_ARCHIVED' })

    return right(new Trash(null))
  }

  /**
   * Whether the record may be deleted for good: only from the trash, so one click never loses a
   * live record without the stopover.
   */
  deletable(): Either<TrashNotArchived, Trash> {
    if (!this.archived) return left({ code: 'TRASH_NOT_ARCHIVED' })

    return right(this)
  }

  equals(other: Trash): boolean {
    return this.deletedAt?.getTime() === other.deletedAt?.getTime()
  }
}
