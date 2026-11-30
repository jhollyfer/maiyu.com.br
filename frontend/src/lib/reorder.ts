/**
 * The position change of a sortable item at the drop: where it started and where it landed, in
 * the same list. What `sortableDrop` (`lib/dnd.ts`) reads from the dnd kit event, and what a test
 * writes by hand.
 */
export type ReorderDrop = {
  readonly initialIndex: number
  readonly index: number
}

/**
 * The order of a list after a reorder, pure and without the drag library, so the table (legacy
 * `@dnd-kit/core`), the board (`@dnd-kit/react`) and the "move" buttons share it. Every function
 * answers `null` when nothing changes, so the caller sends no mutation for a drop in place, and
 * none of them touches the array it received (a cached list is not mutated in place,
 * _doc-lib/tanstack-query.md#guides/updates-from-mutation-responses). Design of lowcodejs
 * (`lib/dnd.ts`: `reorderOnDrop`, `moveToSlot`, `moveByStep`).
 */

/** A copy of `items` with the one at `from` moved to `to`. */
function arrayMove<T>(
  items: ReadonlyArray<T>,
  from: number,
  to: number,
): Array<T> {
  const next = [...items]
  const [moved] = next.splice(from, 1)
  if (moved === undefined) return next
  next.splice(to, 0, moved)
  return next
}

/**
 * The list after a drop, or `null` when it landed where it started or outside the list. During the
 * drag the `OptimisticSortingPlugin` already moved the DOM, so source and target are the same
 * element and the order comes from `initialIndex`/`index`
 * (_doc-lib/dnd-kit.md#react/guides/sortable-state-management,
 * https://dndkit.com/react/guides/sortable-state-management).
 */
export function reorderOnDrop<T>(
  items: ReadonlyArray<T>,
  drop: ReorderDrop | null,
): Array<T> | null {
  if (!drop || drop.initialIndex === drop.index) return null
  if (drop.initialIndex < 0 || drop.initialIndex >= items.length) return null
  if (drop.index < 0 || drop.index >= items.length) return null
  return arrayMove(items, drop.initialIndex, drop.index)
}

/**
 * Moves `item` in `all` to the place of whoever held position `toIndex` in `slots`, the part of
 * `all` that was on screen (only the visible columns, only the item's section). The items that were
 * not on screen keep their place. `null` when nothing changes.
 */
export function moveToSlot<T>(
  all: ReadonlyArray<T>,
  slots: ReadonlyArray<T>,
  item: T,
  toIndex: number,
): Array<T> | null {
  const target = slots[toIndex]
  if (target === undefined) return null
  const from = all.indexOf(item)
  const to = all.indexOf(target)
  if (from === -1 || to === -1 || from === to) return null
  return arrayMove(all, from, to)
}

/**
 * The "move" by click, the single-pointer alternative to dragging (`frontend.md` §10.2, §10.10):
 * `item` goes one slot back (`-1`) or forward (`1`) among the `slots` on screen, and the new order
 * comes out in `all`. `null` at the edge or without the item.
 */
export function moveByStep<T>(
  all: ReadonlyArray<T>,
  slots: ReadonlyArray<T>,
  item: T,
  step: -1 | 1,
): Array<T> | null {
  const index = slots.indexOf(item)
  if (index === -1) return null
  return moveToSlot(all, slots, item, index + step)
}
