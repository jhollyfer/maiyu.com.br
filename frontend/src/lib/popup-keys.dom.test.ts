// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '#/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '#/components/ui/sheet'

/**
 * The trap through the real `ui/` files, patched by the `ui-patches.json`: a Dialog opened inside a
 * Sheet (`DECISIONS.md` #991). `.ts` and `createElement`: `lib/` holds no JSX (`frontend.md` §1.1).
 */
const h = createElement

function button(id: string): React.ReactElement {
  return h('button', { id, key: id, type: 'button' }, id)
}

function nested(withDialog = true): React.ReactElement {
  return h(
    Sheet,
    { defaultOpen: true },
    h(
      SheetContent,
      { showCloseButton: false },
      h(SheetTitle, null, 'Painel'),
      h(SheetDescription, null, 'Fora'),
      button('s-0'),
      button('s-1'),
      withDialog &&
        h(
          Dialog,
          { defaultOpen: true },
          h(
            DialogContent,
            { showCloseButton: false },
            h(DialogTitle, null, 'Dentro'),
            h(DialogDescription, null, 'Aninhado'),
            button('d-0'),
            button('d-1'),
          ),
        ),
    ),
  )
}

describe('PopupKeys in the real Dialog inside a Sheet', () => {
  const original = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'getClientRects',
  )

  beforeEach(() => {
    // jsdom lays nothing out: every element counts as rendered.
    Object.defineProperty(Element.prototype, 'getClientRects', {
      configurable: true,
      value: (): { length: number } => ({ length: 1 }),
    })
  })
  afterEach(() => {
    if (original)
      Object.defineProperty(Element.prototype, 'getClientRects', original)
  })

  it('Tab on the last item of the inner Dialog wraps inside it, not into the Sheet', async () => {
    render(nested())
    const last = await screen.findByRole('button', { name: 'd-1' })
    last.focus()

    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'd-0' }),
    )
  })

  it('Shift+Tab on the first item of the inner Dialog goes to its last', async () => {
    render(nested())
    const first = await screen.findByRole('button', { name: 'd-0' })
    first.focus()

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'd-1' }),
    )
  })

  it('the Sheet alone still traps its own items', async () => {
    render(nested(false))
    const sheetLast = await screen.findByRole('button', { name: 's-1' })
    sheetLast.focus()

    fireEvent.keyDown(sheetLast, { key: 'Tab' })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 's-0' }),
    )
  })
})
