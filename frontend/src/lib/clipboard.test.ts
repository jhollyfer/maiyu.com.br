// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import { copyText, showForManualCopy } from './clipboard'

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}))

beforeEach(() => {
  vi.mocked(toast.success).mockReset()
  vi.mocked(toast.error).mockReset()
})

describe('copyText', () => {
  it('when the clipboard takes the text, it confirms only after the write', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    const copied = await copyText('abc', { success: 'Copiado', failure: 'x' })

    expect(copied).toBe(true)
    expect(writeText).toHaveBeenCalledWith('abc')
    expect(toast.success).toHaveBeenCalledWith('Copiado', { id: undefined })
  })

  it('when the browser refuses, the toast says so and offers to show the text for manual copy', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: () => Promise.reject(new Error('denied')) },
    })

    const copied = await copyText('abc', { failure: 'Não copiou', id: 'k' })

    expect(copied).toBe(false)
    expect(toast.success).not.toHaveBeenCalled()
    const [title, options] = vi.mocked(toast.error).mock.calls[0] ?? []
    expect(title).toBe('Não copiou')
    expect(options).toMatchObject({
      id: 'k',
      description: m.kit_clipboard_denied(),
    })
    expect(options?.action).toMatchObject({ label: m.kit_clipboard_show() })
    showForManualCopy('abc')
    const manual = vi.mocked(toast).mock.lastCall?.[1]
    expect(manual).toMatchObject({ duration: Infinity, closeButton: true })
    const body = manual?.description
    if (typeof body === 'function') throw new Error('Expected a text field')
    const view = render(body)
    const field = view.getByRole('textbox', { name: m.kit_clipboard_prompt() })
    fireEvent.focus(field)
    expect(field).toMatchObject({
      value: 'abc',
      readOnly: true,
      selectionStart: 0,
      selectionEnd: 3,
    })
  })
})
