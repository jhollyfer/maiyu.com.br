import type * as React from 'react'

import { useIsUploading } from '#/components/common/uploading-context/uploading-context'
import { Button } from '#/components/ui/button'
import { Spinner } from '#/components/ui/spinner'
import { m } from '#/paraglide/messages'
import type { Merge } from '@maiyu/shared'

type SubmitButtonProps = Merge<
  React.ComponentProps<typeof Button>,
  {
    /** Is the mutation in flight? Shows the spinner and locks the button. */
    readonly isPending?: boolean
    readonly children: React.ReactNode
  }
>

/**
 * The save button of every panel form.
 *
 * It exists for a single reason: it locks itself while an **upload** is in
 * progress. The attachment is sent when the file is chosen, and the form only learns
 * the `id` after the file exists - saving in the middle sends a payload without the
 * attachment, and the record is born without an image, with no error to give it away.
 *
 * A component and not two lines on each screen because there is one form per
 * resource - news, event, podcast, video, album, testimonial, user -, and
 * two lines repeated seven times are seven chances to forget on an eighth.
 *
 * It also hands the field being edited its blur before the submit (DECISIONS.md #897): a field that
 * commits on blur (a mask, a date being typed, an editor that debounces) still held the old value when
 * the click on "Salvar" landed, and the submit validated what was there before the last keystrokes.
 * `pointerdown` comes before the `click` that submits, so the blur's `onChange` reaches the form in
 * time. From lowcodejs (`form-shell/form-shell-actions.tsx`, MENU-01).
 */
export function SubmitButton({
  isPending,
  disabled,
  children,
  onPointerDown,
  ...props
}: SubmitButtonProps): React.JSX.Element {
  const isUploading = useIsUploading()

  return (
    <Button
      type="submit"
      disabled={disabled || isPending || isUploading}
      onPointerDown={(event) => {
        const active = document.activeElement
        if (active instanceof HTMLElement && active !== event.currentTarget) {
          active.blur()
        }
        onPointerDown?.(event)
      }}
      {...props}
    >
      {isPending && <Spinner aria-label={m.kit_loading()} className="size-4" />}
      {children}
    </Button>
  )
}
