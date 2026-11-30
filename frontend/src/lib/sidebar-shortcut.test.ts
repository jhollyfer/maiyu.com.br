// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { SidebarShortcut } from './sidebar-shortcut'

function press(target: Element, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  })
  target.dispatchEvent(event)

  return event
}

describe('SidebarShortcut.matches', () => {
  it('Ctrl+B or Cmd+B on the page toggles the sidebar; B alone does not', () => {
    expect(
      SidebarShortcut.matches(
        press(document.body, { key: 'b', ctrlKey: true }),
      ),
    ).toBe(true)
    expect(
      SidebarShortcut.matches(
        press(document.body, { key: 'b', metaKey: true }),
      ),
    ).toBe(true)
    expect(SidebarShortcut.matches(press(document.body, { key: 'b' }))).toBe(
      false,
    )
  })

  it('inside an editable field or a rich editor, the shortcut stays with the field', () => {
    const input = document.createElement('input')
    const editor = document.createElement('div')
    editor.setAttribute('contenteditable', 'true')
    const paragraph = document.createElement('p')
    editor.append(paragraph)
    document.body.append(input, editor)

    expect(
      SidebarShortcut.matches(press(input, { key: 'b', ctrlKey: true })),
    ).toBe(false)
    expect(
      SidebarShortcut.matches(press(paragraph, { key: 'b', ctrlKey: true })),
    ).toBe(false)
  })

  it('a key someone already handled is left alone', () => {
    const event = press(document.body, { key: 'b', ctrlKey: true })
    event.preventDefault()

    expect(SidebarShortcut.matches(event)).toBe(false)
  })
})
