// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PopupKeys } from './popup-keys'
import type { PopupKeyEvent } from './popup-keys'

type Probe = Readonly<{ popup: HTMLElement; byId: (id: string) => HTMLElement }>

function element(
  tag: string,
  id: string,
  attributes: Readonly<Record<string, string>> = {},
): HTMLElement {
  const node = document.createElement(tag)
  node.id = id
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value)
  }
  return node
}

function mount(): Probe {
  document.body.replaceChildren()
  const popup = element('div', 'popup', { tabindex: '-1', role: 'dialog' })
  popup.append(
    element('input', 'first'),
    element('button', 'mid'),
    element('button', 'off', { disabled: '' }),
    element('button', 'last'),
  )
  document.body.append(
    element('a', 'skip', { href: '#main' }),
    element('span', 'guard-before', {
      tabindex: '0',
      'data-base-ui-focus-guard': '',
    }),
    popup,
    element('span', 'guard-after', {
      tabindex: '0',
      'data-base-ui-focus-guard': '',
    }),
  )
  const byId = (id: string): HTMLElement => {
    const found = document.getElementById(id)
    if (!(found instanceof HTMLElement)) throw new Error(`#${id} missing`)
    return found
  }
  return { popup, byId }
}

function press(
  popup: HTMLElement,
  key: string,
  modifiers: Partial<
    Pick<
      PopupKeyEvent,
      'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey' | 'defaultPrevented'
    >
  > = {},
): { prevented: boolean } {
  const result = { prevented: false }
  PopupKeys.trapTab({
    key,
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    defaultPrevented: false,
    ...modifiers,
    target: document.activeElement,
    currentTarget: popup,
    preventDefault: () => {
      result.prevented = true
    },
  })
  return result
}

describe('PopupKeys.trapTab', () => {
  const original = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'getClientRects',
  )
  let hidden = ''

  beforeEach(() => {
    // jsdom lays nothing out: every element counts as rendered, except the one named `hidden`.
    hidden = ''
    Object.defineProperty(Element.prototype, 'getClientRects', {
      configurable: true,
      value: function (this: Element): { length: number } {
        if (this.id === hidden) return { length: 0 }
        return { length: 1 }
      },
    })
  })
  afterEach(() => {
    if (original)
      Object.defineProperty(Element.prototype, 'getClientRects', original)
  })

  it('Tab on the last tabbable goes to the first, and the browser does not move', () => {
    const { popup, byId } = mount()
    byId('last').focus()
    expect(press(popup, 'Tab').prevented).toBe(true)
    expect(document.activeElement).toBe(byId('first'))
  })

  it('Shift+Tab on the first, or on the popup itself, goes to the last', () => {
    const { popup, byId } = mount()
    byId('first').focus()
    expect(press(popup, 'Tab', { shiftKey: true }).prevented).toBe(true)
    expect(document.activeElement).toBe(byId('last'))

    popup.focus()
    expect(press(popup, 'Tab', { shiftKey: true }).prevented).toBe(true)
    expect(document.activeElement).toBe(byId('last'))
  })

  it('leaves Tab in the middle to the browser', () => {
    const { popup, byId } = mount()
    byId('mid').focus()
    expect(press(popup, 'Tab').prevented).toBe(false)
    expect(press(popup, 'Tab', { shiftKey: true }).prevented).toBe(false)
    expect(document.activeElement).toBe(byId('mid'))
  })

  it('ignores other keys, modified Tab and a Tab already handled', () => {
    const { popup, byId } = mount()
    byId('last').focus()
    expect(press(popup, 'Enter').prevented).toBe(false)
    expect(press(popup, 'Tab', { ctrlKey: true }).prevented).toBe(false)
    expect(press(popup, 'Tab', { altKey: true }).prevented).toBe(false)
    expect(press(popup, 'Tab', { metaKey: true }).prevented).toBe(false)
    expect(press(popup, 'Tab', { defaultPrevented: true }).prevented).toBe(
      false,
    )
    expect(document.activeElement).toBe(byId('last'))
  })

  it('skips the Base UI guards, disabled controls and what is not laid out', () => {
    const { popup, byId } = mount()
    expect(PopupKeys.tabbables(popup).map((element) => element.id)).toEqual([
      'first',
      'mid',
      'last',
    ])
    hidden = 'last'
    byId('mid').focus()
    expect(press(popup, 'Tab').prevented).toBe(true)
    expect(document.activeElement).toBe(byId('first'))
  })

  it('counts every editable contenteditable, and not contenteditable="false"', () => {
    const { popup } = mount()
    popup.append(
      element('div', 'ce-empty', { contenteditable: '' }),
      element('div', 'ce-true', { contenteditable: 'true' }),
      element('div', 'ce-plain', { contenteditable: 'plaintext-only' }),
      element('div', 'ce-false', { contenteditable: 'false' }),
    )
    expect(PopupKeys.tabbables(popup).map((each) => each.id)).toEqual([
      'first',
      'mid',
      'last',
      'ce-empty',
      'ce-true',
      'ce-plain',
    ])
  })

  it('in nested popups only the innermost acts: the outer one leaves the key alone', () => {
    const { popup: outer, byId } = mount()
    // A Dialog opened inside a Sheet is a portal: its DOM is outside the Sheet, but the React
    // event still crosses the Sheet's handler (the outer capture runs first).
    const inner = element('div', 'inner', { tabindex: '-1', role: 'dialog' })
    inner.append(element('button', 'd-0'), element('button', 'd-1'))
    document.body.append(inner)
    byId('d-1').focus()

    expect(press(outer, 'Tab').prevented).toBe(false)
    expect(document.activeElement).toBe(byId('d-1'))
    expect(press(inner, 'Tab').prevented).toBe(true)
    expect(document.activeElement).toBe(byId('d-0'))
  })

  it('a popup rendered inside another popup DOM is still the innermost one', () => {
    const { popup: outer, byId } = mount()
    const inner = element('div', 'inner', {
      tabindex: '-1',
      role: 'alertdialog',
    })
    inner.append(element('button', 'a-0'), element('button', 'a-1'))
    outer.append(inner)
    byId('a-1').focus()

    expect(press(outer, 'Tab').prevented).toBe(false)
    expect(press(inner, 'Tab').prevented).toBe(true)
    expect(document.activeElement).toBe(byId('a-0'))
  })
})

describe('PopupKeys.keyDown', () => {
  function run(target: Element, own?: () => void): boolean {
    const result = { skipped: false }
    PopupKeys.keyDown(own)({
      target,
      preventBaseUIHandler: () => {
        result.skipped = true
      },
    })
    return result.skipped
  }

  it('skips the Base UI handler only for a key from a dnd-kit sortable handle', () => {
    const handle = element('div', 'item', {
      'aria-roledescription': 'sortable',
    })
    const grip = element('span', 'grip')
    handle.append(grip)
    document.body.replaceChildren(handle, element('button', 'plain'))

    expect(run(grip)).toBe(true)
    expect(run(handle)).toBe(true)
    expect(run(element('button', 'plain'))).toBe(false)
  })

  it('runs the caller handler first', () => {
    const calls: Array<string> = []
    run(element('button', 'plain'), () => calls.push('own'))
    expect(calls).toEqual(['own'])
  })
})

describe('PopupKeys.onActivateKey', () => {
  function key(
    value: string,
    target: EventTarget,
    currentTarget: EventTarget,
  ): { prevented: boolean; activated: number } {
    const result = { prevented: false, activated: 0 }
    PopupKeys.onActivateKey(() => {
      result.activated += 1
    })({
      key: value,
      target,
      currentTarget,
      preventDefault: () => {
        result.prevented = true
      },
    })
    return result
  }

  it('Enter and Space on the element itself call the handler, and Space does not scroll', () => {
    const card = element('div', 'card', { role: 'button', tabindex: '0' })
    expect(key('Enter', card, card)).toEqual({ prevented: true, activated: 1 })
    expect(key(' ', card, card)).toEqual({ prevented: true, activated: 1 })
  })

  it('ignores other keys and the key that bubbles from a control inside', () => {
    const card = element('div', 'card', { tabindex: '0' })
    const checkbox = element('input', 'check', { type: 'checkbox' })
    card.append(checkbox)
    expect(key('a', card, card)).toEqual({ prevented: false, activated: 0 })
    expect(key(' ', checkbox, card)).toEqual({ prevented: false, activated: 0 })
  })
})
