import * as React from 'react'

import type { MessagePart } from '#/paraglide/runtime'

type MarkupPart = Exclude<MessagePart, { type: 'text' }>

/** What the renderer of a tag receives: the text inside it and the options written in the message. */
export type MessageMarkupTagProps = {
  /** The content between `{#tag}` and `{/tag}`; `null` in a standalone `{#tag/}`. */
  readonly children: React.ReactNode
  /** `{#link to=|/terms|}` arrives as `{ to: '/terms' }`. */
  readonly options: MarkupPart['options']
}

/** How each tag of the message becomes an element, by the name the message gave it. */
export type MessageMarkupTags = Readonly<
  Record<string, (props: MessageMarkupTagProps) => React.ReactNode>
>

type MessageMarkupProps = {
  /** `m.key.parts(inputs)`: the sentence already in the language of the request, in pieces. */
  readonly parts: ReadonlyArray<MessagePart>
  readonly tags: MessageMarkupTags
}

/**
 * Draws a Paraglide message that has markup: the link or the emphasis in the middle of a sentence
 * falls in a different place in each language, so the tag lives in the message
 * (`"Leia os {#link}termos{/link}"`) and the translator decides where it goes. Never three keys glued
 * around a `<Link>` (`i18n.md` §2).
 *
 * It reads `message.parts()`, the low-level API the page documents for custom rendering, and
 * follows the fallbacks written there: a wrapping tag without a renderer shows its children, a
 * standalone one shows nothing. The `ParaglideMessage` of `@inlang/paraglide-js-react` does the same
 * over the same `parts()`; the house keeps this file instead of one more dependency in every
 * project (_doc-lib/paraglide.md#/markup, https://paraglidejs.com/markup, "Low-level API:
 * `message.parts()`" and "Type safety and fallback behavior"; `DECISIONS.md` #1213). Tags nest.
 *
 * Base: adacaibs `routes/_public/-components/message-markup.tsx` (the lowcodejs has no markup in
 * its messages: its dialogs take the text by slot).
 */
export function MessageMarkup({
  parts,
  tags,
}: MessageMarkupProps): React.JSX.Element {
  // One list of nodes per open tag; the first is the sentence itself.
  const levels: Array<Array<React.ReactNode>> = [[]]
  // The options of each open tag: they are written on the opening, and the closing draws.
  const opened: Array<MarkupPart['options']> = []

  parts.forEach((part, index) => {
    if (part.type === 'text') {
      levels.at(-1)?.push(part.value)

      return
    }

    if (part.type === 'markup-start') {
      levels.push([])
      opened.push(part.options)

      return
    }

    let children: React.ReactNode = null
    let drawn: React.ReactNode = null
    let options = part.options
    if (part.type === 'markup-end') {
      // A closing tag with nothing open is a broken message: the text already drawn stays.
      if (levels.length === 1) return

      children = levels.pop()
      drawn = children
      options = opened.pop() ?? options
    }

    const renderer = tags[part.name]
    if (renderer) drawn = renderer({ children, options })

    levels.at(-1)?.push(<React.Fragment key={index}>{drawn}</React.Fragment>)
  })

  return <>{levels.flat()}</>
}
