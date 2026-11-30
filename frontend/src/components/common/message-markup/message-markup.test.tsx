// @vitest-environment jsdom

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { MessageMarkup } from '#/components/common/message-markup/message-markup'
import { m } from '#/paraglide/messages'
import type { MessagePart } from '#/paraglide/runtime'

function text(value: string): MessagePart {
  return { type: 'text', value }
}

function tag(
  type: 'markup-start' | 'markup-end' | 'markup-standalone',
  name: string,
  options: Record<string, unknown> = {},
): MessagePart {
  return { type, name, options, attributes: {} }
}

describe('MessageMarkup', () => {
  it('draws a compiled message with the tag where the translator put it', () => {
    const { container } = render(
      <p>
        <MessageMarkup
          parts={m.kit_maiyu_credit.parts()}
          tags={{ link: ({ children }) => <strong>{children}</strong> }}
        />
      </p>,
    )

    expect(container.textContent).toBe(m.kit_maiyu_credit())
    expect(container.querySelector('strong')?.textContent).toBe('Maiyu')
  })

  it('hands the options of the tag to its renderer', () => {
    const { container } = render(
      <MessageMarkup
        parts={[
          text('Leia os '),
          tag('markup-start', 'link', { to: '/terms' }),
          text('termos'),
          tag('markup-end', 'link'),
        ]}
        tags={{
          link: ({ children, options }) => (
            <span data-to={String(options.to)}>{children}</span>
          ),
        }}
      />,
    )

    expect(container.querySelector('span')?.dataset.to).toBe('/terms')
    expect(container.textContent).toBe('Leia os termos')
  })

  it('a tag inside another keeps the order of the sentence', () => {
    const { container } = render(
      <MessageMarkup
        parts={[
          text('a '),
          tag('markup-start', 'outer'),
          text('b '),
          tag('markup-start', 'inner'),
          text('c'),
          tag('markup-end', 'inner'),
          text(' d'),
          tag('markup-end', 'outer'),
          text(' e'),
        ]}
        tags={{
          outer: ({ children }) => <em>{children}</em>,
          inner: ({ children }) => <strong>{children}</strong>,
        }}
      />,
    )

    expect(container.textContent).toBe('a b c d e')
    expect(container.querySelector('em')?.textContent).toBe('b c d')
    expect(container.querySelector('em strong')?.textContent).toBe('c')
  })

  it('a standalone tag is drawn without children', () => {
    const { container } = render(
      <MessageMarkup
        parts={[
          text('linha'),
          tag('markup-standalone', 'break'),
          text('outra'),
        ]}
        tags={{ break: () => <br /> }}
      />,
    )

    expect(container.querySelectorAll('br')).toHaveLength(1)
  })

  it('without a renderer, a wrapping tag shows its text and a standalone one shows nothing', () => {
    const { container } = render(
      <MessageMarkup
        parts={[
          tag('markup-start', 'unknown'),
          text('texto'),
          tag('markup-end', 'unknown'),
          tag('markup-standalone', 'icon'),
        ]}
        tags={{}}
      />,
    )

    expect(container.textContent).toBe('texto')
    expect(container.childElementCount).toBe(0)
  })
})
