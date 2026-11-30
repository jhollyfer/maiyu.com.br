import * as React from 'react'

import { Textarea } from '#/components/ui/textarea'
import type { Merge } from '@maiyu/shared'

/** The box's text and the list it stands for. */
class TextList {
  /** One line per item, with no blanks and no spaces at the ends. */
  static items(text: string): Array<string> {
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  }
}

type TextListFieldProps = Merge<
  Omit<React.ComponentProps<typeof Textarea>, 'value' | 'onChange'>,
  {
    readonly value: ReadonlyArray<string> | null | undefined
    readonly onValueChange: (value: Array<string>) => void
  }
>

/**
 * The field for short text lists: tags, presenters, guests.
 *
 * **One line per item, in a `Textarea`.** A repeatable field with add and remove buttons would cost its own
 * state and a `useFieldArray` for the same result, and nobody types the
 * third tag without already having the first two in mind.
 *
 * The ceilings (how many items, how long each) are **not** here: whoever
 * knows them is the validator, and the consumer's `FieldError` is where they appear.
 * Repeating the number in this file would guarantee the two diverged.
 */
export function TextListField({
  value,
  onValueChange,
  ...props
}: TextListFieldProps): React.JSX.Element {
  const joined = (value ?? []).join('\n')
  const [text, setText] = React.useState(joined)
  const [seen, setSeen] = React.useState(joined)

  /**
   * The value that came from outside - opening the edit, `form.reset()` -, checked on
   * render and not in a `useEffect` (the "reset state on render" of
   * `_standards/frontend.md` §2): without the effect, the box does not paint the old value
   * for a frame before correcting itself.
   *
   * The box keeps the raw text, and not the list formatted back: the blank
   * line that Enter just opened is not an item yet, and rewriting the
   * box from the list would erase it before the first letter. It only rewrites
   * when the incoming list is a different one from the one this text already represents.
   */
  if (seen !== joined) {
    setSeen(joined)
    if (TextList.items(text).join('\n') !== joined) setText(joined)
  }

  return (
    <Textarea
      data-slot="text-list-field"
      value={text}
      onChange={(event) => {
        setText(event.target.value)
        onValueChange(TextList.items(event.target.value))
      }}
      {...props}
    />
  )
}
