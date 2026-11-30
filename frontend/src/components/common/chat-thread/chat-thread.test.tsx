// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { m } from '#/paraglide/messages'

import { ChatThread } from './chat-thread'
import type { ChatThreadMessage } from './chat-thread'

const MESSAGES: ReadonlyArray<ChatThreadMessage> = [
  {
    id: '1',
    author: 'Loja Centro',
    body: 'Seu pedido saiu para entrega.',
    sentAt: '2026-11-27T14:05:00.000Z',
    mine: false,
  },
  {
    id: '2',
    author: 'Ana',
    body: 'Obrigada!',
    sentAt: '2026-11-27T14:06:00.000Z',
    mine: true,
    delivery: 'failed',
  },
]

beforeAll(() => {
  // O `MessageScroller` mede a viewport; o jsdom não tem estes observadores.
  class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): Array<never> {
      return []
    }
  }
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('IntersectionObserver', Observer)
})

describe('ChatThread', () => {
  it('shows the other side with the author and own messages without it, and a failed send says so', () => {
    render(<ChatThread label="Conversa" messages={MESSAGES} onSend={vi.fn()} />)

    const log = screen.getByRole('log')
    expect(within(log).getByText('Loja Centro')).toBeTruthy()
    expect(within(log).queryByText('Ana')).toBeNull()
    expect(within(log).getByText(m.kit_chat_thread_failed())).toBeTruthy()
  })

  it('Enter sends the trimmed text and the box clears only after the send resolves', async () => {
    const onSend = vi.fn(() => Promise.resolve())
    render(<ChatThread label="Conversa" messages={[]} onSend={onSend} />)
    const box = screen.getByLabelText(m.kit_chat_thread_message())

    fireEvent.change(box, { target: { value: '  Chega em quanto tempo?  ' } })
    fireEvent.keyDown(box, { key: 'Enter' })

    expect(onSend).toHaveBeenCalledWith('Chega em quanto tempo?')
    await waitFor(() => {
      expect(
        screen.getByLabelText<HTMLTextAreaElement>(m.kit_chat_thread_message())
          .value,
      ).toBe('')
    })
  })

  it('Shift+Enter does not send, and a failed send keeps the text', async () => {
    const onSend = vi.fn(() => Promise.reject(new Error('offline')))
    render(<ChatThread label="Conversa" messages={[]} onSend={onSend} />)
    const box = screen.getByLabelText<HTMLTextAreaElement>(
      m.kit_chat_thread_message(),
    )

    fireEvent.change(box, { target: { value: 'Oi' } })
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
    expect(onSend).not.toHaveBeenCalled()

    fireEvent.click(
      screen.getByRole('button', { name: m.kit_chat_thread_send() }),
    )
    await waitFor(() => {
      expect(onSend).toHaveBeenCalledOnce()
    })
    expect(box.value).toBe('Oi')
  })

  it('read only: the conversation shows, with no box', () => {
    render(
      <ChatThread
        label="Conversa"
        messages={MESSAGES}
        onSend={vi.fn()}
        readOnly
      />,
    )

    expect(screen.queryByLabelText(m.kit_chat_thread_message())).toBeNull()
  })
})
