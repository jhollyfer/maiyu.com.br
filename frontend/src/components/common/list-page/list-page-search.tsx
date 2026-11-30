import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '#/components/ui/input-group'
import { useSearchDraft } from '#/hooks/use-search-draft'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

type ListPageSearchProps = Readonly<{
  /** The **applied** term, which lives in the URL. */
  value: string | undefined
  /** Called when the search is applied or cleared. `undefined` clears. */
  onSearch: (term: string | undefined) => void
  placeholder?: string
  className?: string
}>

/**
 * The public listings' search. The semantics (draft × applied term, search on Enter) are the
 * panel's `TableSearchInput`, in one place, `useSearchDraft`; what changes is the appearance, a
 * plain field under the title. No `<form>`: the kit has two (`FormShellContent`, `PlainForm`) and a
 * search is not one; `enterKeyHint="search"` gives the phone's keyboard the "search" key the form
 * used to give.
 */
export function ListPageSearch({
  value,
  onSearch,
  placeholder = m.kit_list_page_search_placeholder(),
  className,
}: ListPageSearchProps): React.JSX.Element {
  const { term, hasTerm, change, apply, clear } = useSearchDraft(
    value,
    onSearch,
  )

  return (
    <InputGroup
      data-slot="list-page-search"
      className={cn('mt-8 max-w-md bg-background', className)}
    >
      <InputGroupAddon>
        <MagnifyingGlassIcon aria-hidden />
      </InputGroupAddon>

      <InputGroupInput
        // No `type="search"`: WebKit draws its own clear button beside the kit's.
        enterKeyHint="search"
        value={term}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return

          event.preventDefault()
          apply()
        }}
      />

      <InputGroupAddon align="inline-end">
        {hasTerm && (
          <InputGroupButton
            variant="ghost"
            size="icon-xs"
            aria-label={m.kit_table_search_clear()}
            onClick={clear}
          >
            <XIcon />
          </InputGroupButton>
        )}
      </InputGroupAddon>
    </InputGroup>
  )
}
