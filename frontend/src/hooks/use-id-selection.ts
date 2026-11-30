import * as React from 'react'

/** The selection of records outside the table: cards, a mosaic, a gallery. */
export type IdSelection = {
  readonly ids: ReadonlySet<string>
  readonly count: number
  readonly isSelected: (id: string) => boolean
  readonly toggle: (id: string, selected: boolean) => void
  /** Selects or clears every id given (the "select all" of what is on screen). */
  readonly setMany: (ids: ReadonlyArray<string>, selected: boolean) => void
  readonly clear: () => void
}

type SelectionState = {
  readonly key: string | number
  readonly ids: ReadonlySet<string>
}

const EMPTY: ReadonlySet<string> = new Set()

/**
 * The ids picked on a screen that is not a `useTable` (whose selection is the table's own,
 * `TableSelectionBar`), for the bulk action over cards.
 *
 * `resetKey` says what the selection belongs to: the page, the filter, the archived/live list
 * (`JSON.stringify(search)`, or the page number). When it changes the selection is empty, so a bulk
 * action never runs over a card the person no longer sees. It is derived and not reset in an
 * effect: the state remembers the key it was written under, and a selection made under another key
 * reads as empty, with no render of the stale ids in between (React, "Adjusting some state when a
 * prop changes", https://react.dev/learn/you-might-not-need-an-effect; not covered by `_doc-lib/`).
 * A primitive key, because an object is a new identity every render and would empty it every time.
 *
 * `visibleIds` are the records on screen. A picked card that left them (archived by someone else,
 * dropped by the refetch) leaves the selection and the count too, in the same derived way, so
 * "Arquivar 3" never counts a card that is gone, and the next write drops it from the stored
 * selection as well. Without it, the selection is what was picked.
 */
export function useIdSelection(
  resetKey: string | number,
  visibleIds?: ReadonlyArray<string>,
): IdSelection {
  const [state, setState] = React.useState<SelectionState>({
    key: resetKey,
    ids: EMPTY,
  })

  const visible = React.useMemo(() => {
    if (!visibleIds) return null
    return new Set(visibleIds)
  }, [visibleIds])

  function onScreen(current: ReadonlySet<string>): ReadonlySet<string> {
    if (!visible) return current
    return new Set([...current].filter((id) => visible.has(id)))
  }

  let ids = EMPTY
  if (state.key === resetKey) ids = onScreen(state.ids)

  // Every write starts from what is on screen: a card that left is gone from the stored
  // selection too, so it does not come back picked when it reappears.
  function write(update: (current: ReadonlySet<string>) => Set<string>): void {
    setState((previous) => {
      let current = EMPTY
      if (previous.key === resetKey) current = onScreen(previous.ids)
      return { key: resetKey, ids: update(current) }
    })
  }

  return {
    ids,
    count: ids.size,
    isSelected: (id) => ids.has(id),
    toggle(id, selected) {
      write((current) => {
        const next = new Set(current)
        if (selected) next.add(id)
        if (!selected) next.delete(id)
        return next
      })
    },
    setMany(many, selected) {
      write((current) => {
        const next = new Set(current)
        for (const id of many) {
          if (selected) next.add(id)
          if (!selected) next.delete(id)
        }
        return next
      })
    },
    clear() {
      write(() => new Set())
    },
  }
}
