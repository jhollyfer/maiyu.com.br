import * as React from 'react'

/**
 * Callback ref that moves focus to the element when it appears.
 *
 * Focus management for a field born from a user action (opening the dialog, entering edit mode,
 * adding a row), instead of the `autoFocus` attribute, which the screen reader treats as a
 * page-load autofocus (`jsx-a11y/no-autofocus`, `frontend.md` §10.2). A Dialog's first field does
 * not need it: the Popup's `initialFocus` already does that (_doc-lib/base-ui.md#react/components/dialog).
 *
 * Focuses once per element: a re-render with the same node does not steal focus back, and a field
 * that remounts (reopened editor) gets focus again. Whoever also needs the `ref` (react-hook-form's
 * `field.ref`) calls both in the same callback. From lowcodejs (`hooks/use-focus-on-mount.ts`).
 */
export function useFocusOnMount<TElement extends HTMLElement>(): (
  element: TElement | null,
) => void {
  const focused = React.useRef<TElement | null>(null)

  return (element: TElement | null): void => {
    if (!element || element === focused.current) return
    focused.current = element
    element.focus()
  }
}
