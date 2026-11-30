import type { Position } from './ordering.value-object.ts'

/**
 * The photo gallery of an aggregate (news, album): the `storages` ids in the order the reader sees
 * them (`_standards/domain.md` §3, a backend-only value object). It persists in a
 * `<resource>_storage` pivot with `position integer not null`, `unique(<resource>_id, storage_id)`
 * and `CASCADE` on both sides, written by `Positions.replacePivot` and read ordered by
 * `position, id`.
 *
 * The invariant is that of an ordered list without repetition: the same file twice is a single
 * photo, and the first place it appears is the one it keeps. Immutable: swapping the gallery
 * means creating another. Sending the array on update replaces the whole gallery in the order
 * received; not sending it keeps it. The cover is a column of its own (`cover_id`, `SET NULL`),
 * not a place in this list (`_standards/backend.md` §5.4).
 */
export class Gallery {
  private constructor(readonly ids: ReadonlyArray<string>) {}

  static create(ids: ReadonlyArray<string>): Gallery {
    return new Gallery([...new Set(ids)])
  }

  /** The same files in the same order: `[a, b]` and `[b, a]` are two galleries. */
  equals(other: Gallery): boolean {
    if (this.ids.length !== other.ids.length) return false

    return this.ids.every((id, index) => other.ids[index] === id)
  }

  /** The list to store in the entity, as a copy. */
  toArray(): string[] {
    return [...this.ids]
  }

  /** Each file with its index, what the pivot stores in `position`. */
  positions(): ReadonlyArray<Position> {
    return this.ids.map((id, position) => ({ id, position }))
  }
}
