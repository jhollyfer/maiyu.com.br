import type * as React from 'react'

import { Checkbox } from '#/components/ui/checkbox'
import type { IdSelection } from '#/hooks/use-id-selection'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

type SelectionCheckboxProps = {
  readonly selection: IdSelection
  readonly id: string
  /** The record's name, read in the box's accessible name ("Selecionar Notícia de março"). */
  readonly label: string
  /** A record the bulk action would refuse (live record on a delete) does not enter the selection. */
  readonly disabled?: boolean
  readonly className?: string
}

/**
 * The box that picks one card for the bulk action (`useIdSelection`), the pair of the table's
 * selection column for a listing drawn as cards or a mosaic.
 *
 * The click stays in the box: a card usually opens the record on click, and picking it must not
 * also navigate. The name carries the record, because a page of boxes all called "Selecionar"
 * tells a screen reader nothing (`frontend.md` §10.2). `ui/checkbox` is Base UI's `Checkbox`,
 * whose `checked` is a boolean (_doc-lib/base-ui.md#react/components/checkbox,
 * https://base-ui.com/react/components/checkbox).
 */
export function SelectionCheckbox({
  selection,
  id,
  label,
  disabled = false,
  className,
}: SelectionCheckboxProps): React.JSX.Element {
  return (
    <span
      role="presentation"
      data-slot="selection-checkbox"
      className={cn('inline-flex', className)}
      onClick={(event) => event.stopPropagation()}
    >
      <Checkbox
        checked={selection.isSelected(id)}
        disabled={disabled}
        onCheckedChange={(checked) => selection.toggle(id, checked)}
        aria-label={m.kit_selection_select_item({ item: label })}
      />
    </span>
  )
}

type SelectionCheckboxAllProps = {
  readonly selection: IdSelection
  /** The ids on screen that can be selected: the "all" is what the person sees, not the whole result. */
  readonly ids: ReadonlyArray<string>
  readonly className?: string
}

/**
 * "Selecionar todos" of the cards on screen. Checked when every one is picked, the dash when only
 * some are: in Base UI the dash is the `indeterminate` prop, not a third value of `checked`
 * (https://base-ui.com/react/components/checkbox). With nothing on screen it is disabled.
 */
export function SelectionCheckboxAll({
  selection,
  ids,
  className,
}: SelectionCheckboxAllProps): React.JSX.Element {
  const picked = ids.filter((id) => selection.isSelected(id)).length
  const all = ids.length > 0 && picked === ids.length

  return (
    <Checkbox
      data-slot="selection-checkbox-all"
      className={className}
      checked={all}
      indeterminate={picked > 0 && !all}
      disabled={ids.length === 0}
      onCheckedChange={(checked) => selection.setMany(ids, checked)}
      aria-label={m.kit_selection_select_all()}
    />
  )
}
