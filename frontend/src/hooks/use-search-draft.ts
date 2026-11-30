import * as React from 'react'

type SearchDraft = {
  /** What is typed. */
  readonly term: string
  readonly hasTerm: boolean
  readonly change: (next: string) => void
  readonly apply: () => void
  readonly clear: () => void
}

/**
 * A search box's draft against the term applied in the URL - the panel's
 * (`TableSearchInput`) and the storefront's (`ListPageSearch`).
 *
 * **Search by action, not by interval.** Whoever applies is Enter or the magnifier: one
 * request and one history entry per search, and the browser's back button
 * goes back one search, not half a word.
 *
 * What is typed is a draft and lives here; what is applied lives in the URL.
 * The two meet again **on render** ("reset state on render",
 * `_standards/frontend.md` §2): when the URL term changes from outside - a "limpar
 * filtros", the back button -, the box follows, with no effect that would erase what
 * was typed between the navigation and the next render.
 *
 * Emptying the field by hand clears immediately: without that the person would see the list
 * filtered by a term that is no longer written anywhere.
 *
 * Whoever navigates is the caller (`onSearch`): the routes are typed, and `?search` is
 * theirs.
 */
export function useSearchDraft(
  value: string | undefined,
  onSearch: (term: string | undefined) => void,
): SearchDraft {
  const [term, setTerm] = React.useState(value ?? '')
  const [applied, setApplied] = React.useState(value)

  if (applied !== value) {
    setApplied(value)
    setTerm(value ?? '')
  }

  function change(next: string): void {
    setTerm(next)

    if (next.trim().length === 0 && value) onSearch(undefined)
  }

  function apply(): void {
    const trimmed = term.trim()

    if (trimmed.length === 0) return
    if (trimmed === value) return

    onSearch(trimmed)
  }

  function clear(): void {
    setTerm('')
    onSearch(undefined)
  }

  return { term, hasTerm: term.length > 0, change, apply, clear }
}
