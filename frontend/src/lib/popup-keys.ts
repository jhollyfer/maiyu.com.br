/** The slice of `React.KeyboardEvent` the trap reads: `KeyboardEvent` of the DOM fits it too. */
export type PopupKeyEvent = Readonly<{
  key: string
  shiftKey: boolean
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  defaultPrevented: boolean
  target: EventTarget | null
  currentTarget: EventTarget | null
  preventDefault: () => void
}>

/** The slice of the Base UI popup event (`BaseUIEvent<React.KeyboardEvent>`) `keyDown` reads. */
export type PopupBaseUIKeyEvent = Readonly<{
  target: EventTarget | null
  preventBaseUIHandler: () => void
}>

/** The slice of `React.KeyboardEvent` `onActivateKey` reads. */
export type ActivationKeyEvent = Readonly<{
  key: string
  target: EventTarget | null
  currentTarget: EventTarget | null
  preventDefault: () => void
}>

const TABBABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  // `contenteditable`, `contenteditable=""`, `="true"` and `="plaintext-only"` are editable; only
  // `="false"` is not (https://html.spec.whatwg.org/multipage/interaction.html#attr-contenteditable).
  '[contenteditable]:not([contenteditable="false"])',
].join(',')

/** The modal popups the `ui/` files render: the Base UI Popup has one of these roles. */
const POPUP = '[role="dialog"], [role="alertdialog"]'

/** A dnd-kit sortable handle (`@dnd-kit/react` sets the role description on the source). */
const SORTABLE = '[aria-roledescription="sortable"]'

/** The two keys that trigger a `role="button"`, as on a native `<button>`. */
const ACTIVATION_KEYS: ReadonlyArray<string> = ['Enter', ' ']

/**
 * The keyboard of the modal popups (Dialog, Sheet, AlertDialog) and of clickable elements that are
 * not `<button>`. The `ui/` files call it through their `// casa:` lines of the `ui-patches.json`.
 * From lowcodejs (`lib/popup-keys.ts`: `trapTab`, `popupKeyDown`, `onActivateKey`).
 */
export class PopupKeys {
  /**
   * Keeps Tab inside the popup (`onKeyDownCapture` of the Popup, `DECISIONS.md` #991).
   *
   * Base UI traps the focus with guards around the popup: Tab past the last item lands on the guard,
   * and the guard sends focus back a frame later (`enqueueFocus`). A burst of Tab lands the next
   * press before that frame, and the focus went through the page behind the modal. Here the wrap
   * happens on the keydown itself, so the browser never moves focus out: on the last tabbable Tab
   * goes to the first, on the first (or on the popup) Shift+Tab goes to the last.
   *
   * Only the **innermost** popup acts. A Dialog opened inside a Sheet is a portal: its DOM is outside
   * the Sheet, but the React event still crosses the Sheet's handlers, and the Sheet's capture runs
   * first. So the trap acts only when the key comes from inside this popup's own DOM and no other
   * popup sits between the target and it. Any other key, a key with a modifier, or a Tab already
   * handled is left alone.
   *
   * `this: void`: the `ui/` files pass the method itself (`onKeyDownCapture={PopupKeys.trapTab}`),
   * and the body never reads `this`, so `@typescript-eslint/unbound-method` accepts the reference.
   */
  static trapTab(this: void, event: PopupKeyEvent): void {
    if (event.key !== 'Tab' || event.defaultPrevented) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const popup = event.currentTarget
    const target = event.target
    if (!(popup instanceof HTMLElement) || !(target instanceof Element)) return
    if (target.closest(POPUP) !== popup) return

    const items = PopupKeys.tabbables(popup)
    const first = items.at(0)
    const last = items.at(-1)
    if (first === undefined || last === undefined) return

    const active = popup.ownerDocument.activeElement
    if (event.shiftKey && (active === first || active === popup)) {
      event.preventDefault()
      last.focus()
      return
    }
    if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  /**
   * The `onKeyDown` of the Popup: the caller's handler, then the dnd-kit exception.
   *
   * The Base UI Popup stops the propagation of the composite keys (arrows, Home, End:
   * `dialog/popup/DialogPopup.mjs` 1.9.0, `COMPOSITE_KEYS` + `stopPropagation`), and the dnd-kit
   * keyboard sensor listens on the window: inside a popup, the keyboard drag picked the item and the
   * arrows never arrived. A key that comes from a sortable handle skips the Base UI handler
   * (`preventBaseUIHandler`, _doc-lib/base-ui.md#react/handbook/customization).
   */
  static keyDown<TEvent extends PopupBaseUIKeyEvent>(
    onKeyDown?: (event: TEvent) => void,
  ): (event: TEvent) => void {
    return (event: TEvent): void => {
      onKeyDown?.(event)
      const target = event.target
      if (target instanceof Element && target.closest(SORTABLE) !== null) {
        event.preventBaseUIHandler()
      }
    }
  }

  /**
   * The `onKeyDown` of a clickable element that is not a `<button>`: Enter and Space call the same
   * click handler, and `preventDefault` holds Space, which would scroll the page.
   *
   * It only reacts when focus is on the element itself: a clickable card usually has a checkbox and
   * a menu inside, and the Space that checks the checkbox bubbles up to the card. It is the pair of
   * `tabIndex={0}` (and of `role="button"`, when there is no control inside; `frontend.md` §10.2).
   */
  static onActivateKey(
    handler: () => void,
  ): (event: ActivationKeyEvent) => void {
    return (event: ActivationKeyEvent): void => {
      if (event.target !== event.currentTarget) return
      if (!ACTIVATION_KEYS.includes(event.key)) return
      event.preventDefault()
      handler()
    }
  }

  /** The tabbables of the popup in DOM order, without the Base UI guards and the hidden ones. */
  static tabbables(root: HTMLElement): Array<HTMLElement> {
    return Array.from(root.querySelectorAll<HTMLElement>(TABBABLE)).filter(
      (element) =>
        !element.hasAttribute('data-base-ui-focus-guard') &&
        !element.closest('[inert]') &&
        element.getClientRects().length > 0,
    )
  }
}
