import * as React from 'react'

export type DocumentCaptureHandlers = Readonly<{
  onPointerDown: (event: PointerEvent) => void
  onKeyDown: (event: KeyboardEvent) => void
}>

/**
 * Listens to `pointerdown` and `keydown` on the document, in the capture phase, while `enabled`
 * is true: the inline editor that closes on a press outside it or on Escape, before the target's
 * own handler (a card that would open, a row that would select) runs.
 *
 * The handlers go through `useEffectEvent`: they always read the current render (the record, the
 * form, the submit) without being dependencies, so the listeners are attached once when `enabled`
 * turns on and removed once when it turns off, instead of being swapped on every render
 * (`frontend.md` §2, "Efeitos": the `useEffectEvent` result never enters the deps). A Dialog or a
 * Popover does not need this: Base UI already dismisses on outside press and Escape. From lowcodejs
 * (`routes/_private/tables/$slug/-use-document-capture.ts`).
 */
export function useDocumentCapture(
  enabled: boolean,
  handlers: DocumentCaptureHandlers,
): void {
  const handlePointerDown = React.useEffectEvent(
    (event: PointerEvent): void => {
      handlers.onPointerDown(event)
    },
  )
  const handleKeyDown = React.useEffectEvent((event: KeyboardEvent): void => {
    handlers.onKeyDown(event)
  })

  React.useEffect((): (() => void) | undefined => {
    if (!enabled) return undefined

    function onPointerDown(event: PointerEvent): void {
      handlePointerDown(event)
    }
    function onKeyDown(event: KeyboardEvent): void {
      handleKeyDown(event)
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return (): void => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [enabled])
}
