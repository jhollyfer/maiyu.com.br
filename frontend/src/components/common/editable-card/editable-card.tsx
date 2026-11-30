import { PencilSimpleIcon } from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import * as React from 'react'

import { DisabledReason } from '#/components/common/disabled-reason/disabled-reason'
import { SubmitButton } from '#/components/common/submit-button/submit-button'
import { Button } from '#/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card'
import { useRequiredContext } from '#/hooks/use-required-context'
import { m } from '#/paraglide/messages'

type EditableCardGroupValue = {
  readonly editing: string | null
  readonly startEditing: (id: string) => void
  readonly stopEditing: () => void
}

const EditableCardGroupContext =
  React.createContext<EditableCardGroupValue | null>(null)

/**
 * The cards of a settings or profile screen that edit one at a time (DECISIONS.md #897): while one
 * is in edit mode, the "Editar" of the others is unavailable, with the reason. Two open at once had
 * two forms over the same record, and saving one sent the other's stale values. From lowcodejs
 * (`routes/_private/settings/-components/settings-editable-card.tsx`), without the settings domain.
 */
export function EditableCardGroup({
  children,
}: {
  readonly children: React.ReactNode
}): React.JSX.Element {
  const [editing, setEditing] = React.useState<string | null>(null)

  return (
    <EditableCardGroupContext
      value={{
        editing,
        startEditing: setEditing,
        stopEditing: () => setEditing(null),
      }}
    >
      {children}
    </EditableCardGroupContext>
  )
}

/** What the edit mode receives: the Cancel/Save row for the end of its `<form>`, and the close. */
export type EditableCardEditProps = {
  readonly actions: React.ReactNode
  /** Leaves the edit mode: call it in the mutation's `onSuccess`. */
  readonly done: () => void
}

type EditableCardProps = {
  /** Unique in the group: which card is being edited. */
  readonly id: string
  readonly icon?: Icon
  readonly title: string
  readonly description?: string
  /** The read mode: usually a `DescriptionList`. */
  readonly view: React.ReactNode
  /**
   * The edit mode: a `<form>` (`PlainForm`) with the fields and `actions` at the end. The mutation,
   * the validation and the call to `done` belong to the screen.
   */
  readonly edit: (props: EditableCardEditProps) => React.ReactNode
  /** The save in flight: the actions lock. */
  readonly pending?: boolean
}

/**
 * A card with its own read and edit modes: "Editar" in the header; while editing, Cancelar and
 * Salvar at the end of the form. Focus follows the mode: entering edit goes to the first field, and
 * leaving (saved or canceled) goes back to "Editar", not to `body`, because the button that had the
 * focus left with the form.
 */
export function EditableCard({
  id,
  icon: TitleIcon,
  title,
  description,
  view,
  edit,
  pending = false,
}: EditableCardProps): React.JSX.Element {
  const group = useRequiredContext(
    EditableCardGroupContext,
    'EditableCard',
    'EditableCardGroup',
  )
  const isEditing = group.editing === id
  const editRef = React.useRef<HTMLButtonElement>(null)
  const contentRef = React.useRef<HTMLDivElement>(null)
  const wasEditing = React.useRef(isEditing)

  React.useEffect(() => {
    if (wasEditing.current === isEditing) return
    wasEditing.current = isEditing

    if (!isEditing) {
      editRef.current?.focus()
      return
    }

    contentRef.current
      ?.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), [role="combobox"], [role="switch"], [role="checkbox"]',
      )
      ?.focus()
  }, [isEditing])

  let reason: string | null = null
  if (!isEditing && group.editing !== null) {
    reason = m.kit_editable_card_other_editing()
  }

  const actions = (
    <div
      data-slot="editable-card-actions"
      className="flex justify-end gap-2 border-t pt-4"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={group.stopEditing}
      >
        {m.kit_editable_card_cancel()}
      </Button>
      <SubmitButton size="sm" isPending={pending}>
        {m.kit_editable_card_save()}
      </SubmitButton>
    </div>
  )

  return (
    <Card data-slot="editable-card" data-editing={isEditing}>
      <CardHeader>
        <CardTitle
          // eslint-disable-next-line jsx-a11y/heading-has-content -- Base UI's `render` fills the `h2` with the title below (DECISIONS.md #861)
          render={<h2 />}
          className="flex items-center gap-2"
        >
          {TitleIcon && (
            <TitleIcon
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
          )}
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {!isEditing && (
          <CardAction>
            <DisabledReason reason={reason}>
              <Button
                ref={editRef}
                type="button"
                variant="outline"
                size="sm"
                disabled={reason !== null}
                aria-label={m.kit_editable_card_edit({ title })}
                onClick={() => group.startEditing(id)}
              >
                <PencilSimpleIcon data-icon="inline-start" />
                {m.kit_editable_card_edit_short()}
              </Button>
            </DisabledReason>
          </CardAction>
        )}
      </CardHeader>
      <CardContent ref={contentRef}>
        {isEditing && edit({ actions, done: group.stopEditing })}
        {!isEditing && view}
      </CardContent>
    </Card>
  )
}
