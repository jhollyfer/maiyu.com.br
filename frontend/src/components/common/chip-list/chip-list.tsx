import type * as React from 'react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '#/components/ui/popover'
import { cn } from '#/lib/cn'
import { splitVisibleChips } from '#/lib/combobox-search'
import { m } from '#/paraglide/messages'

/** One chip: the key and the text it shows. */
export type Chip = {
  readonly id: string
  readonly label: string
}

type ChipListProps = {
  /** The name of the list, for the screen reader and the title of the whole list ("Categorias"). */
  readonly label: string
  readonly chips: ReadonlyArray<Chip>
  /** How many chips show before the "+K"; without it, all of them. */
  readonly limit?: number
  readonly className?: string
}

/**
 * The first `limit` chips of a cell or a card and a "+K" that opens the whole list, instead of a
 * row that grows to five lines with the categories of one record. The cut is the same
 * `splitVisibleChips` of the combobox chips (`lib/combobox-search.ts`), so a cell and the field that
 * edits it count the same way.
 *
 * The "+K" is a button, and not a bare text: the hidden chips have to be reachable by keyboard and
 * by touch, where a `title` tooltip never shows. It opens a `Popover`, and not a tooltip, because
 * the list is content the person reads, not a hint (_doc-lib/base-ui.md#react/components/popover,
 * https://base-ui.com/react/components/popover). Its name says how many are hidden, since "+3" read
 * alone is "plus three" of nothing.
 */
export function ChipList({
  label,
  chips,
  limit,
  className,
}: ChipListProps): React.JSX.Element | null {
  if (chips.length === 0) return null

  const { visible, hiddenCount } = splitVisibleChips(chips, limit)

  return (
    <div
      data-slot="chip-list"
      className={cn('flex flex-wrap items-center gap-1', className)}
    >
      <ul aria-label={label} className="flex flex-wrap items-center gap-1">
        {visible.map((chip) => (
          <li key={chip.id}>
            <Badge variant="secondary">{chip.label}</Badge>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <Popover>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="xs"
                data-slot="chip-list-more"
                aria-label={m.kit_chip_list_more({ count: hiddenCount })}
                onClick={(event) => event.stopPropagation()}
              />
            }
          >
            +{hiddenCount}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64">
            <PopoverHeader>
              <PopoverTitle>{label}</PopoverTitle>
            </PopoverHeader>
            <ul className="flex flex-wrap gap-1">
              {chips.map((chip) => (
                <li key={chip.id}>
                  <Badge variant="secondary">{chip.label}</Badge>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
